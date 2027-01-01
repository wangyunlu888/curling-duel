/* ai.js — AI SHOT SELECTION + PLAYER STRATEGY HINTS
   DRAW / TAKE-OUT / GUARD intents, skill-scaled error, AI sweeping.
   suggestShot() drives the STRATEGY banner and target ring. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var RINK = Curling.RINK, G = Curling.G;
  var SKILL = {
    easy:   { ang: 0.055, pow: 0.16, takeout: 0.25, sweep: 0.3 },
    normal: { ang: 0.028, pow: 0.09, takeout: 0.60, sweep: 0.7 },
    hard:   { ang: 0.013, pow: 0.045, takeout: 0.85, sweep: 1.0 }
  };

  function bestStone(owner) {
    var inHouse = G.stones.filter(function (s) {
      return s.owner === owner && !s.out && Curling.pointsAt(s.x, s.y) > 0;
    });
    inHouse.sort(function (a, b) { return Curling.pointsAt(b.x, b.y) - Curling.pointsAt(a.x, a.y); });
    return inHouse[0] || null;
  }

  /* What should the player throw next? Drives the STRATEGY banner + target ring. */
  Curling.suggestShot = function () {
    var foe = bestStone("A"), mine = bestStone("P");
    var lastStone = Curling.stonesLeft("P") === 1;
    var hammer = G.hammer === "P";

    if (foe && Curling.pointsAt(foe.x, foe.y) >= 3) {
      return { kind: "TAKE-OUT", target: foe,
               detail: "— heavy weight! Knock the blue stone out of the house" };
    }
    if (foe && !mine) {
      return { kind: "TAKE-OUT", target: foe,
               detail: "— blue is counting. Hit it out, or draw past it" };
    }
    if (mine && Curling.pointsAt(mine.x, mine.y) >= 3 && !lastStone) {
      return { kind: "GUARD", target: { x: mine.x, y: mine.y + 118 },
               detail: "— park a guard in front to protect your counting stone" };
    }
    if (lastStone && hammer) {
      return { kind: "DRAW FOR THE WIN", target: { x: RINK.HOUSE.x, y: RINK.HOUSE.y },
               detail: "— hammer last stone: draw to the button and take the end" };
    }
    if (lastStone && !hammer) {
      return { kind: "DRAW", target: { x: RINK.HOUSE.x, y: RINK.HOUSE.y },
               detail: "— no hammer: bury one on the button, make AI earn it" };
    }
    return { kind: "DRAW", target: { x: RINK.HOUSE.x, y: RINK.HOUSE.y },
             detail: "— slide one onto the button (green weight zone)" };
  };

  /* AI delivery: pick intent, aim at target, add skill-scaled error.
     Take-outs get extra weight so the target stone leaves the house. */
  Curling.chooseAiShot = function () {
    var conf = SKILL[G.difficulty] || SKILL.easy;
    var threat = bestStone("P");
    var intent = "DRAW";
    var tx = RINK.HOUSE.x + (Math.random() * 2 - 1) * 22;
    var ty = RINK.HOUSE.y + (Math.random() * 2 - 1) * 22;
    var weightBoost = 1.01;

    if (threat && Curling.pointsAt(threat.x, threat.y) >= 2 && Math.random() < conf.takeout) {
      intent = "TAKE-OUT";
      tx = threat.x; ty = threat.y;
      weightBoost = 1.38;                       // hit weight, not draw weight
    } else if (bestStone("A") && Curling.pointsAt(bestStone("A").x, bestStone("A").y) >= 3
               && Curling.stonesLeft("A") > 1 && Math.random() < 0.5) {
      intent = "GUARD";
      tx = bestStone("A").x; ty = bestStone("A").y + 118;
    }

    var dx = tx - RINK.HACK.x, dy = ty - RINK.HACK.y;
    var speed = Curling.drawSpeedTo(tx, ty) * weightBoost;
    speed *= 1 + (Math.random() * 2 - 1) * conf.pow;
    var ang = Math.atan2(dy, dx) + (Math.random() * 2 - 1) * conf.ang;
    return {
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      spin: (Math.random() * 2 - 1) * 0.5,
      intent: intent
    };
  };

  /* AI sweepers: polish when a draw looks light — leaves a brush trail too. */
  Curling.aiShouldSweep = function (stone) {
    var conf = SKILL[G.difficulty] || SKILL.easy;
    if (!stone || stone.owner !== "A") return false;
    var speed = Math.hypot(stone.vx, stone.vy);
    var distToHouse = Math.hypot(stone.x - RINK.HOUSE.x, stone.y - RINK.HOUSE.y);
    return speed > 30 && speed < 150 && distToHouse > 110 && Math.random() < conf.sweep;
  };
})();
