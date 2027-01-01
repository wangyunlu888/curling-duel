/* state.js — RINK GEOMETRY · MATCH STATE · SCORING RULES · TEAMS
   Single source of truth shared by physics / ai / modes / render / main.
   Teams: RED VIPERS (you) vs BLUE BLIZZARD (AI) — names, colours, badges. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

Curling.RINK = {
  W: 420, H: 540,
  HOUSE: { x: 210, y: 138 },              // centre of the house (the button)
  HACK:  { x: 210, y: 472 },              // delivery point
  RINGS: [                                // outer -> inner, points per stone
    { r: 100, color: "#2f7fd0", pts: 1 },
    { r: 71,  color: "#ffffff", pts: 2 },
    { r: 44,  color: "#e5484d", pts: 3 },
    { r: 19,  color: "#ffffff", pts: 5 }
  ],
  STONE_R: 17,
  STONES_PER_END: 4,
  ENDS: 3
};

/* Physics constants, calibrated so ~35% weight draws to the button. */
Curling.PHYS = {
  FRICTION: 62,          // ice deceleration, px/s^2
  SWEEP_FRICTION: 0.45,  // sweeping cuts friction to 45% -> stone runs farther
  SWEEP_CURL: 0.30,      // sweeping kills most of the curl -> visibly straighter line
  CURL: 34,              // lateral curl acceleration at full spin (visible bend)
  STOP_SPEED: 4,
  RESTITUTION: 0.96      // stone-on-stone energy kept (take-outs carry through)
};

/* localStorage may throw in sandboxed previews — never let it kill the game. */
Curling.store = {
  get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
};

/* Mutable match state. phase: demo | aim | moving | aiwait | endover | matchover */
Curling.G = {
  stones: [],            // stones in play this end
  cur: null,             // stone being aimed / sliding
  aiming: null, dragStart: null,
  endNo: 1, turn: "P",   // P = player (red), A = AI (blue)
  hammer: "A",           // hammer throws LAST stone of the end (big advantage)
  thrownP: 0, thrownA: 0,
  matchP: 0, matchA: 0, endScores: [],
  phase: "aim",
  sweeping: false, aiTimer: 0, settleTimer: 0, shake: 0,
  brushTrail: [],        // polished streaks left by sweeping (visible on the ice)
  slidePath: [],         // faint path of the sliding stone
  strategy: null,        // current suggested shot (see ai.js suggestShot)
  best: Number(Curling.store.get("curling-duel-best") || 0),
  muted: Curling.store.get("curling-muted") === "1",
  difficulty: "easy",
  mode: "match",         // match | tournament | challenge (see modes.js)
  tourRound: 0,          // tournament ladder progress (0..3 opponents beaten)
  challenge: null,       // active challenge definition + throws left
  aimTrim: 0,            // fine-aim angle trim in radians (◀ ▶ buttons)
  turnFlash: 0,          // seconds left on the YOUR TURN / AI TURN banner
  turnFlashText: ""
};

/* Broadcast team identities — badges shown on scoreboard + cover. */
Curling.TEAMS = {
  P: { name: "RED VIPERS",   short: "VIPERS",   badge: "🐍", color: "#e5484d" },
  A: { name: "BLUE BLIZZARD", short: "BLIZZARD", badge: "❄️", color: "#2f7fd0" }
};

/* ---------- scoring ---------- */
Curling.pointsAt = function (x, y) {
  var d = Math.hypot(x - Curling.RINK.HOUSE.x, y - Curling.RINK.HOUSE.y), p = 0;
  for (var i = 0; i < Curling.RINK.RINGS.length; i++)
    if (d <= Curling.RINK.RINGS[i].r) p = Curling.RINK.RINGS[i].pts;
  return p;
};
Curling.liveScore = function (owner) {
  return Curling.G.stones
    .filter(function (s) { return s.owner === owner && !s.out; })
    .reduce(function (a, s) { return a + Curling.pointsAt(s.x, s.y); }, 0);
};
Curling.stonesLeft = function (owner) {
  var g = Curling.G;
  return Curling.RINK.STONES_PER_END - (owner === "P" ? g.thrownP : g.thrownA);
};
Curling.isLastStone = function (owner) {
  return Curling.stonesLeft(owner) === 1 && Curling.G.turn === owner;
};
