/* modes.js — GAME MODES BEYOND THE 3-END DUEL (depth layer)
   1) TOURNAMENT LADDER: beat 4 named AI skips in sequence — Rookie Rink,
      Club Captain, National Ace, World Champion — difficulty, ends and
      hammer pressure ramp each round. Progress persists (safe storage).
   2) SKILL CHALLENGES (3): Button Draw (one stone, score 3+),
      Take-Out Clear (knock both blue counters out), Guard & Hold
      (bury a counter behind your own guard). Star rating per challenge.
   Main duel flow in main.js calls the hooks here; physics/AI unchanged. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var RINK = Curling.RINK, G = Curling.G;

  /* ---------- tournament ladder: 4 escalating opponents ---------- */
  Curling.TOURNAMENT = [
    { name: "ROOKIE RINK",    badge: "🌱", diff: "easy",   ends: 2, blurb: "Learn the ice. Draw weight wins." },
    { name: "CLUB CAPTAIN",   badge: "🧢", diff: "normal", ends: 3, blurb: "Guards up. Take-outs punished." },
    { name: "NATIONAL ACE",   badge: "🎯", diff: "hard",   ends: 3, blurb: "Hits the button. Steals ends." },
    { name: "WORLD CHAMPION", badge: "👑", diff: "hard",   ends: 4, blurb: "The final. Hammer discipline decides." }
  ];
  Curling.tourBest = function () {
    return Number(Curling.store.get("curling-duel-tour") || 0);
  };

  /* ---------- skill challenges: 3 shot-making tests ---------- */
  function stone(owner, x, y, angle) {
    return { x: x, y: y, vx: 0, vy: 0, spin: 0, owner: owner, moving: false, angle: angle || 0 };
  }
  Curling.CHALLENGES = [
    {
      id: "button", name: "BUTTON DRAW", badge: "🎯", throws: 1,
      blurb: "One stone. Land it in the red or better (3+ pts).",
      setup: function () { return []; },
      judge: function () {
        var pts = Curling.liveScore("P");
        return { pass: pts >= 3, stars: pts >= 5 ? 3 : pts >= 3 ? 2 : pts >= 1 ? 1 : 0,
                 text: "You scored " + pts + " — " + (pts >= 5 ? "ON THE BUTTON! ⭐⭐⭐" : pts >= 3 ? "In the red. Challenge cleared!" : "Needed 3+. Feather the weight.") };
      }
    },
    {
      id: "clear", name: "TAKE-OUT CLEAR", badge: "💥", throws: 2,
      blurb: "Two stones. Knock BOTH blue counters out of the house.",
      setup: function () {
        return [stone("A", 196, 128, 0.4), stone("A", 238, 162, -0.7)];
      },
      judge: function () {
        var blueLeft = Curling.liveScore("A"), mine = Curling.liveScore("P");
        var cleared = blueLeft === 0;
        return { pass: cleared, stars: cleared ? (mine > 0 ? 3 : 2) : blueLeft <= 2 ? 1 : 0,
                 text: cleared ? "House cleared!" + (mine > 0 ? " And you stayed counting ⭐⭐⭐" : " Clean take-outs.")
                               : "Blue still counts " + blueLeft + ". Throw heavier, hit nose-on." };
      }
    },
    {
      id: "guard", name: "GUARD & HOLD", badge: "🛡️", throws: 2,
      blurb: "Two stones: park a guard, then draw behind it. Finish counting 3+ with a guard up.",
      setup: function () { return [stone("A", 246, 120, 0.8)]; },
      judge: function () {
        var mine = Curling.liveScore("P");
        var guardUp = G.stones.some(function (s) {
          return s.owner === "P" && !s.out && s.y > RINK.HOUSE.y + 78 && Math.abs(s.x - RINK.HOUSE.x) < 70;
        });
        var pass = mine >= 3 && guardUp;
        return { pass: pass, stars: pass ? (mine >= 5 ? 3 : 2) : mine >= 1 ? 1 : 0,
                 text: pass ? "Buried behind the guard — textbook curling!"
                            : "Need 3+ counting AND a guard in front. You had " + mine + (guardUp ? " with guard." : ", no guard.") };
      }
    }
  ];
  Curling.challengeStars = function (id) {
    return Number(Curling.store.get("curling-duel-ch-" + id) || 0);
  };

  /* Start a challenge: preset board, player throws only, no AI turns. */
  Curling.setupChallenge = function (idx) {
    var def = Curling.CHALLENGES[idx];
    G.mode = "challenge";
    G.challenge = { def: def, idx: idx, throwsLeft: def.throws };
    G.endNo = 1; G.matchP = 0; G.matchA = 0; G.endScores = [];
    G.hammer = "P"; G.turn = "P";
    G.thrownP = 0; G.thrownA = RINK.STONES_PER_END;
    G.stones = def.setup();
    G.brushTrail = []; G.slidePath = [];
    G.cur = stone("P", RINK.HACK.x, RINK.HACK.y, 0);
    G.aiming = null; G.phase = "aim";
    G.strategy = { kind: def.name, target: { x: RINK.HOUSE.x, y: RINK.HOUSE.y }, detail: "— " + def.blurb };
    return def;
  };

  /* After each challenge throw settles: next stone or final judging. */
  Curling.challengeAfterSettle = function () {
    var ch = G.challenge;
    ch.throwsLeft--;
    if (ch.throwsLeft > 0) {
      G.turn = "P"; G.phase = "aim";
      G.cur = stone("P", RINK.HACK.x, RINK.HACK.y, 0);
      return { done: false, msg: ch.throwsLeft + " stone left — " + ch.def.blurb };
    }
    var verdict = ch.def.judge();
    if (verdict.stars > Curling.challengeStars(ch.def.id))
      Curling.store.set("curling-duel-ch-" + ch.def.id, String(verdict.stars));
    G.phase = "matchover"; G.cur = null;
    return { done: true, verdict: verdict };
  };

  /* Tournament match finished: advance, retry, or crown the champion. */
  Curling.tournamentAfterMatch = function (diff) {
    var round = Curling.TOURNAMENT[G.tourRound];
    if (diff > 0) {
      var beaten = G.tourRound + 1;
      if (beaten > Curling.tourBest())
        Curling.store.set("curling-duel-tour", String(beaten));
      if (beaten >= Curling.TOURNAMENT.length)
        return { champion: true, title: "👑 TOURNAMENT CHAMPION!",
                 text: "You beat " + round.badge + " " + round.name + " and conquered the ladder!\nRED VIPERS take the crown." };
      var next = Curling.TOURNAMENT[beaten];
      return { advance: true, title: "🏆 " + round.name + " BEATEN!",
               text: "Next opponent: " + next.badge + " " + next.name + "\n" + next.blurb };
    }
    return { retry: true, title: diff === 0 ? "🤝 DRAWN MATCH" : round.badge + " " + round.name + " HOLDS",
             text: "The ladder waits. Rematch " + round.name + " — " + round.blurb };
  };
})();
