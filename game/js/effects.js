/* effects.js — VISUAL JUICE ONLY (never touches physics/scoring)
   Score confetti + expanding rings, collision ice-chips, motion ghosts,
   floating +N labels, house sparkles. Capped + short-lived for stills. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var G = Curling.G;
  var MAX_PARTICLES = 160, MAX_GHOSTS = 14;
  var particles = [];   // {x,y,vx,vy,life,maxLife,size,color,grav}
  var labels = [];      // {x,y,text,color,life}
  var ghosts = [];      // {x,y,owner,angle,life} fading stone after-images
  var rings = [];       // {x,y,owner,life} expanding settle/score rings
  var ghostTimer = 0;

  function push(p) {
    particles.push(p);
    if (particles.length > MAX_PARTICLES) particles.splice(0, particles.length - MAX_PARTICLES);
  }

  /* Confetti burst when a stone stops in the house. Colour = scoring team. */
  function scoreBurst(x, y, owner, pts) {
    var colors = owner === "P"
      ? ["#e5484d", "#ffd166", "#ffffff", "#ff8fa3"]
      : ["#2f7fd0", "#9fd8ff", "#ffffff", "#ffd166"];
    var n = 16 + pts * 7, i, ang, sp;
    for (i = 0; i < n; i++) {
      ang = Math.random() * Math.PI * 2;
      sp = 34 + Math.random() * 95;
      push({
        x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 46,
        life: 0, maxLife: 0.75 + Math.random() * 0.55,
        size: 1.8 + Math.random() * 2.6,
        color: colors[i % colors.length], grav: 150
      });
    }
    labels.push({
      x: x, y: y - 26, text: "+" + pts,
      color: owner === "P" ? "#e5484d" : "#1c6fc4", life: 0
    });
    rings.push({ x: x, y: y, owner: owner, life: 0 });   // score ring pulse
  }

  /* Ice-chip sparks where two stones collide; harder hit = bigger spray. */
  function collisionSparks(x, y, strength) {
    if (strength < 55) return;
    var n = Math.min(26, Math.round(6 + strength / 14)), i, ang, sp;
    for (i = 0; i < n; i++) {
      ang = Math.random() * Math.PI * 2;
      sp = 40 + Math.random() * Math.min(190, strength);
      push({
        x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30,
        life: 0, maxLife: 0.32 + Math.random() * 0.3,
        size: 1.1 + Math.random() * 1.9,
        color: i % 3 ? "#ffffff" : "#ffd166", grav: 260
      });
    }
  }

  /* Ambient sparkles drifting over the house on the demo / cover screen. */
  function houseSparkle() {
    var HOUSE = Curling.RINK.HOUSE;
    var ang = Math.random() * Math.PI * 2, r = Math.random() * 96;
    push({
      x: HOUSE.x + Math.cos(ang) * r, y: HOUSE.y + Math.sin(ang) * r,
      vx: (Math.random() - 0.5) * 12, vy: -14 - Math.random() * 18,
      life: 0, maxLife: 1.1 + Math.random() * 0.9,
      size: 1.2 + Math.random() * 1.8,
      color: Math.random() < 0.4 ? "#ffd166" : "#ffffff", grav: -8
    });
  }

  /* Advance effects; also records motion ghosts of the sliding stone. */
  function update(dt) {
    var i, p;
    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = labels.length - 1; i >= 0; i--) {
      labels[i].life += dt;
      labels[i].y -= 26 * dt;
      if (labels[i].life > 1.25) labels.splice(i, 1);
    }
    for (i = rings.length - 1; i >= 0; i--) {
      rings[i].life += dt;
      if (rings[i].life > 0.9) rings.splice(i, 1);
    }
    for (i = ghosts.length - 1; i >= 0; i--) {
      ghosts[i].life -= dt * 2.6;
      if (ghosts[i].life <= 0) ghosts.splice(i, 1);
    }
    /* Ghost trail: snapshot the delivered stone while it is travelling. */
    ghostTimer -= dt;
    if (G.phase === "moving" && G.cur && !G.cur.out && ghostTimer <= 0) {
      var sp = Math.hypot(G.cur.vx, G.cur.vy);
      if (sp > 70) {
        ghosts.push({ x: G.cur.x, y: G.cur.y, owner: G.cur.owner, angle: G.cur.angle, life: 1 });
        if (ghosts.length > MAX_GHOSTS) ghosts.shift();
      }
      ghostTimer = 0.035;
    }
    if (G.phase === "demo" && Math.random() < dt * 7) houseSparkle();
  }

  Curling.effects = {
    particles: particles, labels: labels, ghosts: ghosts, rings: rings,
    scoreBurst: scoreBurst, collisionSparks: collisionSparks, update: update
  };
})();
