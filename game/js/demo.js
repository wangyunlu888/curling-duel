/* demo.js — COVER / ATTRACT SCENE (honest screenshot, own code)
   Mid-end standoff END 2/3, VIPERS 9:8 BLIZZARD, hammer with player,
   brush-trail sweep line into the house, mode select on the panel. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var RINK = Curling.RINK, G = Curling.G;

  function stone(owner, x, y, angle) {
    return { x: x, y: y, vx: 0, vy: 0, spin: 0, owner: owner, moving: false, angle: angle || 0 };
  }

  /* Lay a believable swept line: quadratic curve from hack to house,
     recorded in the same brushTrail / slidePath format physics uses. */
  function layDemoSweepLine() {
    var p0 = { x: RINK.HACK.x, y: RINK.HACK.y };
    var p1 = { x: 128, y: 330 };                    // control point: the curl
    var p2 = { x: 196, y: 150 };                    // into the house
    G.brushTrail = []; G.slidePath = [];
    var steps = 46, i, t, x, y, dx, dy, len;
    for (i = 0; i <= steps; i++) {
      t = i / steps;
      x = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
      y = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y;
      dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
      dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
      len = Math.hypot(dx, dy) || 1;
      if (i % 2 === 0) G.slidePath.push({ x: x, y: y });
      if (t > 0.34) {                                // sweeping starts mid-sheet
        G.brushTrail.push({
          x: x, y: y, px: -dy / len, py: dx / len,
          owner: "P", life: 0.55 + 0.45 * t          // freshest near the house
        });
      }
    }
  }

  /* Set up the cover scene. Scoreboard reads END 2/3, YOU 9 : 8 AI,
     this end 7 : 5, one stone each left, hammer with the player. */
  Curling.setupDemo = function () {
    G.phase = "demo";
    G.endNo = 2;
    G.matchP = 2; G.matchA = 3;                     // banked from end 1
    G.endScores = [[2, 3]];
    G.hammer = "P";                                  // player throws last
    G.turn = "P";
    G.thrownP = 3; G.thrownA = 3;                    // one stone each remains
    G.stones = [
      stone("P", 198, 126, 0.5),                     // red on the button edge: 5
      stone("P", 252, 178, -0.4),                    // red counting: 2
      stone("A", 232, 120, 0.9),                     // blue counting: 3
      stone("A", 176, 176, -0.8),                    // blue counting: 2
      stone("A", 186, 252, 0.3)                      // blue guard out front
    ];
    G.cur = stone("P", RINK.HACK.x, RINK.HACK.y, 0); // hammer stone, ready
    G.aiming = null; G.dragStart = null; G.sweeping = false;
    G.strategy = {
      kind: "TAKE-OUT",
      target: G.stones[2],
      detail: "— hammer last stone: knock blue out, keep the house"
    };
    layDemoSweepLine();
  };
})();
