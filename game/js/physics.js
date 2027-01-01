/* physics.js — STONE PHYSICS (pure simulation, headless-testable)
   Sliding friction, spin curl, sweeping (farther + straighter + brush
   trail), elastic stone collisions, take-outs exit via back board,
   aim preview with fine-trim. Events via Curling.hooks. */
"use strict";
var Curling = window.Curling || (window.Curling = {});
Curling.hooks = Curling.hooks || {};

(function () {
  var RINK = Curling.RINK, PHYS = Curling.PHYS, G = Curling.G;
  var R = RINK.STONE_R;

  function speedOf(s) { return Math.hypot(s.vx, s.vy); }
  Curling.allStopped = function () {
    return G.stones.every(function (s) { return speedOf(s) < PHYS.STOP_SPEED; });
  };

  /* Record a polished brush streak under the brooms while sweeping. */
  function layBrushTrail(s) {
    var last = G.brushTrail[G.brushTrail.length - 1];
    if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 7) {
      var sp = speedOf(s) || 1;
      G.brushTrail.push({
        x: s.x, y: s.y,
        px: -s.vy / sp, py: s.vx / sp,   // perpendicular, for streak width
        owner: s.owner, life: 1
      });
      if (G.brushTrail.length > 220) G.brushTrail.shift();
    }
  }
  function laySlidePath(s) {
    var last = G.slidePath[G.slidePath.length - 1];
    if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 10) {
      G.slidePath.push({ x: s.x, y: s.y });
      if (G.slidePath.length > 90) G.slidePath.shift();
    }
  }

  /* Advance the simulation by dt seconds. Returns true while anything moves. */
  Curling.stepPhysics = function (dt) {
    var anyMoving = false;
    for (var i = 0; i < G.stones.length; i++) {
      var s = G.stones[i], speed = speedOf(s);
      if (speed < PHYS.STOP_SPEED) { s.vx = s.vy = 0; s.moving = false; continue; }
      anyMoving = true; s.moving = true;
      var isCur = (s === G.cur);
      var sweeping = isCur && G.sweeping;

      if (isCur) {
        /* Curl: lateral bend that grows as the stone slows.
           Sweeping suppresses it — the line visibly straightens. */
        var curl = s.spin * PHYS.CURL * (sweeping ? PHYS.SWEEP_CURL : 1) * Math.min(1, speed / 160);
        s.vx += (-s.vy / speed) * curl * dt;
        s.vy += ( s.vx / speed) * curl * dt;
        s.angle += s.spin * dt * 2.2;
        laySlidePath(s);
        if (sweeping) {
          layBrushTrail(s);
          if (Curling.hooks.onSweep) Curling.hooks.onSweep(s);
        }
      }

      var friction = PHYS.FRICTION * (sweeping ? PHYS.SWEEP_FRICTION : 1);
      var ns = Math.max(0, speed - friction * dt);
      s.vx *= ns / speed; s.vy *= ns / speed;
      s.x += s.vx * dt;  s.y += s.vy * dt;

      /* Side boards: dead bounce. Back boards: stone is OUT of play —
         a take-out must not bounce back into the house. */
      if (s.x < R)            { s.x = R;            if (s.vx < 0) { s.vx = -s.vx * 0.15; wall(); } }
      if (s.x > RINK.W - R)   { s.x = RINK.W - R;   if (s.vx > 0) { s.vx = -s.vx * 0.15; wall(); } }
      if (s.y < R || s.y > RINK.H - R) {
        s.y = Math.max(R, Math.min(RINK.H - R, s.y));
        if (Math.abs(s.vy) > 40) { s.out = true; s.vx = s.vy = 0; s.moving = false; wall(); }
        else s.vy = -s.vy * 0.15;
      }
    }

    /* Stone-on-stone: equal-mass elastic collision, slight loss.
       A heavy take-out therefore drives the target stone out of the house. */
    for (var a = 0; a < G.stones.length; a++) for (var b = a + 1; b < G.stones.length; b++) {
      var s1 = G.stones[a], s2 = G.stones[b];
      if (s1.out || s2.out) continue;
      var dx = s2.x - s1.x, dy = s2.y - s1.y, d = Math.hypot(dx, dy);
      if (d === 0) { dx = 0.01; dy = 0; d = 0.01; }
      if (d < R * 2) {
        var nx = dx / d, ny = dy / d, overlap = R * 2 - d;
        s1.x -= nx * overlap / 2; s1.y -= ny * overlap / 2;
        s2.x += nx * overlap / 2; s2.y += ny * overlap / 2;
        var rel = (s1.vx - s2.vx) * nx + (s1.vy - s2.vy) * ny;
        if (rel > 0) {
          var impulse = rel * PHYS.RESTITUTION;
          s1.vx -= nx * impulse; s1.vy -= ny * impulse;
          s2.vx += nx * impulse; s2.vy += ny * impulse;
          if (Curling.hooks.onClack) Curling.hooks.onClack(rel, (s1.x + s2.x) / 2, (s1.y + s2.y) / 2);
          if (rel > 150) G.shake = Math.min(5, rel / 70);
        }
      }
    }
    return anyMoving;
  };
  function wall() { if (Curling.hooks.onWall) Curling.hooks.onWall(); }

  /* Fade brush streaks slowly so a swept line stays readable in screenshots. */
  Curling.fadeTrails = function (dt) {
    for (var i = G.brushTrail.length - 1; i >= 0; i--) {
      G.brushTrail[i].life -= dt * 0.05;
      if (G.brushTrail[i].life <= 0) G.brushTrail.splice(i, 1);
    }
  };

  /* Aim preview: same physics, no collisions. Shows where weight + curl land. */
  Curling.previewPath = function (vx, vy, spin) {
    var x = RINK.HACK.x, y = RINK.HACK.y, pts = [], dt = 1 / 60;
    for (var i = 0; i < 420; i++) {
      var speed = Math.hypot(vx, vy);
      if (speed < PHYS.STOP_SPEED) break;
      var curl = spin * PHYS.CURL * Math.min(1, speed / 160);
      vx += (-vy / speed) * curl * dt;
      vy += ( vx / speed) * curl * dt;
      var ns = Math.max(0, speed - PHYS.FRICTION * dt);
      vx *= ns / speed; vy *= ns / speed;
      x += vx * dt; y += vy * dt;
      if (x < R || x > RINK.W - R || y < R || y > RINK.H - R) break;
      if (i % 5 === 0) pts.push([x, y]);
    }
    return { pts: pts, end: [x, y] };
  };

  /* Pull-back drag -> delivery velocity. ~35% weight = draw to the button,
     60%+ = take-out weight. */
  Curling.aimVelocity = function (aiming) {
    var pull = Math.hypot(aiming.dx, aiming.dy);
    var power = Math.min(1, pull / 200);
    var speed = 120 + power * 260;
    var ang = Math.atan2(-aiming.dy, -aiming.dx) + (G.aimTrim || 0);   // ◀ ▶ fine trim
    return { vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, power: power };
  };

  /* Initial speed needed to stop exactly at a target (draw weight), from v^2=2ad. */
  Curling.drawSpeedTo = function (tx, ty) {
    var dist = Math.hypot(tx - RINK.HACK.x, ty - RINK.HACK.y);
    return Math.sqrt(2 * PHYS.FRICTION * dist);
  };
})();
