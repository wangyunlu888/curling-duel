/* main.js — GAME FLOW · INPUT · HUD · MAIN LOOP
   Modes: 3-end duel / tournament ladder / skill challenges (modes.js).
   Hammer rule: hammer throws the LAST stone of an end; end loser gains
   hammer, blank end keeps it. Fine-aim trim, turn banners, live HUD. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var RINK = Curling.RINK, G = Curling.G;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("cv"), msgEl = $("msg"), spinEl = $("spin"),
      sweepBtn = $("sweep"), diffEl = $("diff");

  Curling.initRender(cv);
  Curling.hooks.onClack = function (v, x, y) {
    Curling.sfx.clack(v);
    if (x !== undefined) Curling.effects.collisionSparks(x, y, v);
  };
  Curling.hooks.onWall = function () { Curling.sfx.wall(); };
  var sweepSoundAt = 0;
  Curling.hooks.onSweep = function () {
    var now = performance.now();
    if (now - sweepSoundAt > 180) { sweepSoundAt = now; Curling.sfx.sweep(); }
  };

  function endsTotal() { return G.endsTotal || RINK.ENDS; }
  function flashTurn(text) { G.turnFlashText = text; G.turnFlash = 1.15; }

  /* ---------- HUD ---------- */
  function updateHud() {
    var liveP = Curling.liveScore("P"), liveA = Curling.liveScore("A");
    // After an end is banked (endover/matchover) matchP already includes
    // this end's stones, which stay on the ice — do not count them twice.
    var banked = (G.phase === "endover" || G.phase === "matchover");
    $("scoreP").textContent = G.matchP + (banked ? 0 : liveP);
    $("scoreA").textContent = G.matchA + (banked ? 0 : liveA);
    $("endScoreP").textContent = liveP;
    $("endScoreA").textContent = liveA;
    $("dotsP").textContent = "●".repeat(Curling.stonesLeft("P")) + "○".repeat(RINK.STONES_PER_END - Curling.stonesLeft("P"));
    $("dotsA").textContent = "●".repeat(Curling.stonesLeft("A")) + "○".repeat(RINK.STONES_PER_END - Curling.stonesLeft("A"));
    $("endInfo").textContent = G.mode === "challenge" ? "🎯 CHALLENGE"
      : G.mode === "tournament" ? "🏆 ROUND " + (G.tourRound + 1) + "/4 · END " + G.endNo + "/" + endsTotal()
      : "END " + G.endNo + " / " + endsTotal();
    $("bestInfo").textContent = G.mode === "tournament"
      ? Curling.TOURNAMENT[G.tourRound].badge + " " + Curling.TOURNAMENT[G.tourRound].name
      : G.mode === "challenge" ? G.challenge.def.badge + " " + G.challenge.def.name
      : "BEST WIN " + (G.best || "—");
    $("hammerInfo").textContent = "HAMMER: " + (G.hammer === "P" ? "YOU" : "AI") + " · last stone";
    $("teamP").classList.toggle("hasHammer", G.hammer === "P");
    $("teamA").classList.toggle("hasHammer", G.hammer === "A");
    $("teamP").classList.toggle("turn", G.turn === "P" && G.phase !== "matchover");
    $("teamA").classList.toggle("turn", G.turn === "A" && G.phase !== "matchover");
    $("turnInfo").textContent =
      G.phase === "matchover" ? "MATCH OVER" :
      G.phase === "endover" ? "END OVER" :
      G.turn === "P" ? (Curling.isLastStone("P") && G.hammer === "P" ? "🔨 HAMMER STONE!" : "YOUR TURN")
                     : (Curling.isLastStone("A") && G.hammer === "A" ? "🔨 AI HAMMER" : "AI TURN");
    if ((G.phase === "aim" || G.phase === "demo") && G.turn === "P" && G.strategy) {
      $("strategyKind").textContent = G.strategy.kind;
      $("strategyDetail").textContent = G.strategy.detail;
    }
  }

  Curling.refreshHud = updateHud;   // let demo/staging refresh the board

  /* ---------- flow ---------- */
  function newStone(owner) {
    G.cur = { x: RINK.HACK.x, y: RINK.HACK.y, vx: 0, vy: 0, spin: 0, owner: owner, moving: false, angle: 0 };
    G.aiming = null;
  }
  function startEnd() {
    G.stones = []; G.thrownP = 0; G.thrownA = 0;
    G.brushTrail = []; G.slidePath = [];
    G.turn = G.hammer === "P" ? "A" : "P";        // non-hammer throws first
    G.phase = "aim";
    $("overlay").classList.remove("show");
    newStone(G.turn);
    G.strategy = Curling.suggestShot();
    updateHud();
    if (G.turn === "A") { G.phase = "aiwait"; G.aiTimer = 0.9; msgEl.textContent = "AI to throw first — you hold the hammer 🔨"; flashTurn("❄️ BLIZZARD TO THROW"); }
    else { msgEl.textContent = "Pull back on your stone and release to throw"; flashTurn("🐍 YOUR TURN"); }
  }
  function resetMatch() {
    $("demoPanel").classList.add("hide");
    G.mode = "match"; G.endsTotal = RINK.ENDS; G.challenge = null;
    G.difficulty = diffEl.value;
    G.matchP = 0; G.matchA = 0; G.endNo = 1; G.endScores = [];
    G.hammer = "A";                                // AI hammer in end 1, you throw first
    startEnd();
  }
  function startTournament(round) {
    $("demoPanel").classList.add("hide");
    var opp = Curling.TOURNAMENT[round];
    G.mode = "tournament"; G.tourRound = round; G.challenge = null;
    G.endsTotal = opp.ends; G.difficulty = opp.diff; diffEl.value = opp.diff;
    G.matchP = 0; G.matchA = 0; G.endNo = 1; G.endScores = [];
    G.hammer = "A";
    startEnd();
    msgEl.textContent = "🏆 " + opp.badge + " " + opp.name + " — " + opp.blurb;
    flashTurn("🏆 " + opp.name);
  }
  function startChallenge(idx) {
    $("demoPanel").classList.add("hide");
    var def = Curling.setupChallenge(idx);
    msgEl.textContent = def.badge + " " + def.name + ": " + def.blurb;
    flashTurn(def.badge + " " + def.name);
    updateHud();
  }
  function throwStone(vx, vy, spin, intent) {
    G.cur.vx = vx; G.cur.vy = vy; G.cur.spin = spin; G.cur.moving = true;
    G.phase = "moving"; G.settleTimer = 0; G.slidePath = [];
    G.stones.push(G.cur);
    if (G.cur.owner === "P") {
      G.thrownP++; sweepBtn.disabled = false;
      msgEl.textContent = "Sliding… hold SWEEP to polish it straighter & farther!";
    } else {
      G.thrownA++;
      msgEl.textContent = intent === "TAKE-OUT" ? "AI throws a TAKE-OUT! 💥"
                        : intent === "GUARD" ? "AI lays a guard…"
                        : "AI draws toward the house…";
    }
    Curling.sfx.deliver();
    updateHud();
  }
  function afterSettle() {
    G.stones.forEach(function (s) { s.vx = s.vy = 0; s.moving = false; });
    sweepBtn.disabled = true; G.sweeping = false;
    var last = G.cur; G.cur = null;
    var pts = Curling.pointsAt(last.x, last.y);
    if (pts > 0 && !last.out) Curling.effects.scoreBurst(last.x, last.y, last.owner, pts);
    if (last.owner === "P" && pts > 0) Curling.sfx.score(pts);
    if (G.mode === "challenge") {
      var res = Curling.challengeAfterSettle();
      if (!res.done) { msgEl.textContent = res.msg; flashTurn("🎯 " + res.msg.split(" —")[0].toUpperCase()); }
      else {
        var v = res.verdict;
        $("ovTitle").textContent = v.pass ? "⭐".repeat(Math.max(1, v.stars)) + " CHALLENGE CLEARED!" : "🎯 CHALLENGE FAILED";
        $("ovDetail").textContent = G.challenge.def.badge + " " + G.challenge.def.name + "\n" + v.text +
          "\nBest: " + "⭐".repeat(Curling.challengeStars(G.challenge.def.id)) || "—";
        $("nextBtn").textContent = "↺ RETRY CHALLENGE";
        msgEl.textContent = v.text;
        if (v.pass) Curling.sfx.win(); else Curling.sfx.lose();
        $("overlay").classList.add("show");
      }
      updateHud(); return;
    }
    if (G.thrownP >= RINK.STONES_PER_END && G.thrownA >= RINK.STONES_PER_END) { endEnd(); return; }
    G.turn = G.turn === "P" ? "A" : "P";
    newStone(G.turn);
    if (G.turn === "A") {
      G.phase = "aiwait"; G.aiTimer = 1.0; flashTurn("❄️ BLIZZARD TURN");
      msgEl.textContent = (pts > 0 ? "Nice — +" + pts + " in the house! " : "Missed the house. ") + "AI to throw…";
    } else {
      G.phase = "aim"; flashTurn(Curling.isLastStone("P") && G.hammer === "P" ? "🔨 HAMMER STONE!" : "🐍 YOUR TURN");
      G.strategy = Curling.suggestShot();
      msgEl.textContent = pts > 0 ? "AI counts +" + pts + ". Your stone — " + G.strategy.kind + "?"
                                  : "AI missed. Your stone — " + G.strategy.kind + "?";
    }
    updateHud();
  }
  function endEnd() {
    var p = Curling.liveScore("P"), a = Curling.liveScore("A");
    G.matchP += p; G.matchA += a; G.endScores.push([p, a]);
    if (p !== a) Curling.effects.scoreBurst(RINK.HOUSE.x, RINK.HOUSE.y, p > a ? "P" : "A", Math.max(p, a));
    G.cur = null;
    /* Stones stay on the ice behind the overlay — the house tells the story. */
    var lastEnd = G.endNo >= endsTotal();
    if (lastEnd) {
      G.phase = "matchover";
      var diff = G.matchP - G.matchA;
      if (diff > G.best) { G.best = diff; Curling.store.set("curling-duel-best", String(G.best)); }
      if (G.mode === "tournament") {
        var tr = Curling.tournamentAfterMatch(diff);
        G.tourResult = tr;
        $("ovTitle").textContent = tr.title;
        $("nextBtn").textContent = tr.champion ? "👑 PLAY AGAIN" : tr.advance ? "🏆 NEXT OPPONENT ▶" : "↺ REMATCH";
        if (diff > 0) Curling.sfx.win(); else Curling.sfx.lose();
      } else {
        $("ovTitle").textContent = diff > 0 ? "🏆 VIPERS WIN!" : diff < 0 ? "❄️ BLIZZARD WINS" : "🤝 TIED MATCH";
        if (diff > 0) Curling.sfx.win(); else if (diff < 0) Curling.sfx.lose();
        $("nextBtn").textContent = "PLAY AGAIN ▶";
      }
      msgEl.textContent = "Match over — final " + G.matchP + " : " + G.matchA;
    } else {
      G.phase = "endover";
      /* Hammer passes to the team that lost the end; blank end keeps it. */
      if (p > a) G.hammer = "A"; else if (a > p) G.hammer = "P";
      $("ovTitle").textContent = "END " + G.endNo + " COMPLETE";
      $("nextBtn").textContent = "NEXT END ▶";
      msgEl.textContent = "End " + G.endNo + ": you " + p + " — " + a + " AI · hammer to " + (G.hammer === "P" ? "YOU 🔨" : "AI 🔨");
    }
    $("ovDetail").textContent =
      G.endScores.map(function (s, i) { return "END " + (i + 1) + "   YOU " + s[0] + " : " + s[1] + " AI"; }).join("\n") +
      "\nTOTAL   YOU " + G.matchP + " : " + G.matchA + " AI" +
      (lastEnd && G.mode === "tournament" && G.tourResult ? "\n" + G.tourResult.text
       : lastEnd ? "" : "\n🔨 Hammer next end: " + (G.hammer === "P" ? "VIPERS (last stone)" : "BLIZZARD (last stone)"));
    $("overlay").classList.add("show");
    updateHud();
  }
  $("nextBtn").addEventListener("click", function () {
    Curling.sfx.unlock();
    if (G.phase === "matchover" && G.mode === "challenge") startChallenge(G.challenge.idx);
    else if (G.phase === "matchover" && G.mode === "tournament") {
      var tr = G.tourResult || {};
      if (tr.champion) { G.tourRound = 0; resetMatch(); }
      else if (tr.advance) startTournament(G.tourRound + 1);
      else startTournament(G.tourRound);
    }
    else if (G.phase === "matchover") resetMatch();
    else { G.endNo++; startEnd(); }
  });
  $("reset").addEventListener("click", function () { Curling.sfx.unlock(); resetMatch(); });

  /* ---------- sound toggle ---------- */
  function updateMute() { $("mute").textContent = G.muted ? "🔇 MUTED" : "🔊 SOUND"; }
  $("mute").addEventListener("click", function () {
    G.muted = !G.muted;
    Curling.store.set("curling-muted", G.muted ? "1" : "0");
    updateMute();
    if (!G.muted) Curling.sfx.score(1);
  });
  updateMute();
  diffEl.addEventListener("change", function () {
    G.difficulty = diffEl.value;
    msgEl.textContent = "AI level: " + diffEl.options[diffEl.selectedIndex].text;
  });

  /* ---------- input: pull-back delivery ---------- */
  function posOf(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * RINK.W / r.width, y: (e.clientY - r.top) * RINK.H / r.height };
  }
  cv.addEventListener("pointerdown", function (e) {
    Curling.sfx.unlock();
    if (G.phase !== "aim" || G.turn !== "P" || !G.cur) return;
    e.preventDefault();
    G.dragStart = posOf(e); G.aiming = { dx: 0, dy: 0 };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* older browser */ }
  });
  cv.addEventListener("pointermove", function (e) {
    if (!G.dragStart) return;
    var p = posOf(e);
    G.aiming = { dx: p.x - G.dragStart.x, dy: p.y - G.dragStart.y };
  });
  function releaseAim() {
    if (!G.dragStart || !G.cur) { G.dragStart = null; G.aiming = null; return; }
    var pull = Math.hypot(G.aiming.dx, G.aiming.dy);
    if (pull > 14 && G.phase === "aim" && G.turn === "P") {
      var v = Curling.aimVelocity(G.aiming);
      var intent = v.power > 0.55 ? "TAKE-OUT" : "DRAW";
      throwStone(v.vx, v.vy, Number(spinEl.value) / 100, intent);
    }
    G.dragStart = null; G.aiming = null;
  }
  cv.addEventListener("pointerup", releaseAim);
  cv.addEventListener("pointercancel", function () { G.dragStart = null; G.aiming = null; });
  cv.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });

  /* ---------- sweeping input ---------- */
  function setSweep(on) {
    G.sweeping = !!on && G.phase === "moving" && !!G.cur && G.cur.owner === "P";
  }
  sweepBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); Curling.sfx.unlock(); setSweep(true); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
    sweepBtn.addEventListener(ev, function () { setSweep(false); });
  });
  window.addEventListener("keydown", function (e) { if (e.code === "Space") { e.preventDefault(); setSweep(true); } });
  window.addEventListener("keyup", function (e) { if (e.code === "Space") setSweep(false); });

  /* ---------- main loop ---------- */
  function step(dt) {
    if (G.phase === "aiwait") {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0) {
        var shot = Curling.chooseAiShot();
        throwStone(shot.vx, shot.vy, shot.spin, shot.intent);
      }
      return;
    }
    if (G.phase !== "moving") return;
    if (G.cur && G.cur.owner === "A") G.sweeping = Curling.aiShouldSweep(G.cur);
    var moving = Curling.stepPhysics(dt);
    if (!moving || Curling.allStopped()) {
      G.settleTimer += dt;
      if (G.settleTimer > 0.45) afterSettle();
    } else G.settleTimer = 0;
    updateHud();   // live this-end score while stones slide
  }
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    step(dt / 2); step(dt / 2);          // two substeps: steadier collisions
    if (G.phase !== "demo") Curling.fadeTrails(dt);   // cover sweep line stays put
    if (G.turnFlash > 0) G.turnFlash -= dt;
    Curling.effects.update(dt);
    Curling.draw(Number(spinEl.value) / 100);
    requestAnimationFrame(frame);
  }
  /* Fine-aim trim: nudge the delivery line by 0.4° per tap. */
  function setTrim(deg) {
    G.aimTrim = Math.max(-0.12, Math.min(0.12, (G.aimTrim || 0) + deg * Math.PI / 180));
    $("trimVal").textContent = (G.aimTrim * 180 / Math.PI).toFixed(1) + "°";
  }
  $("trimL").addEventListener("click", function () { setTrim(-0.4); });
  $("trimR").addEventListener("click", function () { setTrim(0.4); });

  /* Cover first: demo standoff + mode select. Real play starts on tap. */
  $("tourBtn").addEventListener("click", function () {
    Curling.sfx.unlock(); startTournament(Math.min(Curling.tourBest(), 3));
  });
  $("chalBtn").addEventListener("click", function () {
    Curling.sfx.unlock(); $("chalRow").classList.toggle("hide");
  });
  Array.prototype.forEach.call(document.querySelectorAll(".chalPick"), function (btn) {
    btn.addEventListener("click", function () {
      Curling.sfx.unlock(); startChallenge(Number(btn.getAttribute("data-ch")));
    });
  });
  /* Cover progress labels: ladder + challenge stars earned so far. */
  (function () {
    var tb = Curling.tourBest();
    $("tourProg").textContent = tb >= 4 ? "👑 champion — replay ladder"
      : tb > 0 ? tb + "/4 beaten · next: " + Curling.TOURNAMENT[tb].name : "4 opponents · ladder";
    var stars = Curling.CHALLENGES.reduce(function (a, c) { return a + Curling.challengeStars(c.id); }, 0);
    $("chalProg").textContent = stars > 0 ? "⭐ " + stars + "/9 stars earned" : "3 skill tests · earn ⭐";
  })();
  $("playBtn").addEventListener("click", function () {
    Curling.sfx.unlock();
    resetMatch();
  });
  $("demoHowClose").addEventListener("click", function () {
    $("demoHow").classList.add("hide");
  });
  $("helpBtn").addEventListener("click", function () {
    $("helpOverlay").classList.toggle("show");
  });
  $("helpClose").addEventListener("click", function () {
    $("helpOverlay").classList.remove("show");
  });
  Curling.setupDemo();
  msgEl.textContent = "🔨 Hammer stone ready — press PLAY to start the match!";
  updateHud();
  requestAnimationFrame(frame);
})();
