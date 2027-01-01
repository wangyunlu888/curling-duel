/* render.js — ARENA + RINK DRAWING (screenshot-first)
   Floodlit arena: crowd silhouette, light cones, original ad boards
   ("SWEEP HARD", "VIPERS vs BLIZZARD"), perspective ice shading, house,
   stones, brush trail, aim guide, big weight readout, turn banner.
   Every state (cover / aim / slide+sweep / settle / overlay) reads in
   a still at 768px wide: house, both teams, labels, score context. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var RINK = Curling.RINK, G = Curling.G;
  var W = RINK.W, H = RINK.H, R = RINK.STONE_R, HOUSE = RINK.HOUSE;
  var cv = null, ctx = null;

  /* Fixed ice texture (seeded once so screenshots look consistent). */
  var speckles = [], scratches = [], i;
  for (i = 0; i < 260; i++) speckles.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, a: Math.random() * 0.16 + 0.04 });
  for (i = 0; i < 36; i++) scratches.push({ x: Math.random() * W, y: Math.random() * H, l: 20 + Math.random() * 70, a: Math.random() * 0.1 + 0.03, ang: (Math.random() - 0.5) * 0.5 });

  Curling.initRender = function (canvas) { cv = canvas; ctx = canvas.getContext("2d"); };

  function drawStone(x, y, owner, active, angle, scale) {
    var color = owner === "P" ? "#e5484d" : "#2f7fd0";
    var r = R * (scale || 1);
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.ellipse(2, 6 * (scale || 1), r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(25,55,85,.30)"; ctx.fill();
    var g = ctx.createRadialGradient(-6, -8, 3, 0, 0, r + 3);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.45, "#d7e3ee");
    g.addColorStop(0.8, "#9db4c8"); g.addColorStop(1, "#7590a8");
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = "rgba(60,85,110,.75)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(90,115,140,.45)"; ctx.lineWidth = 2; ctx.stroke();
    var g2 = ctx.createRadialGradient(-4, -5, 2, 0, 0, r * 0.6);
    g2.addColorStop(0, "#ffffff"); g2.addColorStop(0.25, color); g2.addColorStop(1, color);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.fillStyle = g2; ctx.fill();
    ctx.save(); ctx.rotate(angle || 0);
    ctx.strokeStyle = "rgba(40,55,72,.9)"; ctx.lineWidth = 5 * (scale || 1); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-8 * (scale || 1), 0); ctx.lineTo(8 * (scale || 1), 0); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8 * (scale || 1), -1.6); ctx.lineTo(8 * (scale || 1), -1.6); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(-6 * (scale || 1), -9 * (scale || 1), 6 * (scale || 1), 3.4 * (scale || 1), -0.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.65)"; ctx.fill();
    if (active) {
      var pulse = 1 + Math.sin(performance.now() / 220) * 0.06;
      ctx.beginPath(); ctx.arc(0, 0, (r + 6) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,159,28,.95)"; ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* Remaining stones racked at the bottom corners — both teams always visible. */
  function drawStoneRacks() {
    var leftP = Curling.stonesLeft("P"), leftA = Curling.stonesLeft("A"), k;
    ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
    for (k = 0; k < leftP; k++) drawStone(30 + k * 30, H - 24, "P", false, 0, 0.62);
    for (k = 0; k < leftA; k++) drawStone(W - 30 - k * 30, H - 24, "A", false, 0, 0.62);
    ctx.fillStyle = "rgba(25,65,105,.75)";
    if (leftP) ctx.fillText("YOU", 30 + (leftP - 1) * 15, H - 42);
    if (leftA) ctx.fillText("AI", W - 30 - (leftA - 1) * 15, H - 42);
  }

  /* Deterministic crowd so cover screenshots are consistent. */
  var crowd = [];
  (function () { var seed = 42; function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var cols = ["#ffd166", "#ff8fa3", "#9fd8ff", "#ffffff", "#51d88a", "#ffb340"];
    for (var i = 0; i < 150; i++) crowd.push({ x: 6 + rnd() * (W - 12), y: 4 + rnd() * 20, r: 1.6 + rnd() * 1.8, c: cols[i % cols.length] });
  })();
  function drawArena() {
    /* Crowd band behind the house + floodlight cones. */
    ctx.fillStyle = "#0a2748"; ctx.fillRect(0, 0, W, 30);
    crowd.forEach(function (d) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.globalAlpha = 0.75; ctx.fillStyle = d.c; ctx.fill(); ctx.globalAlpha = 1; });
    ctx.fillStyle = "rgba(255,209,102,.95)"; ctx.font = "900 10px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("★ CURLING DUEL ARENA ★", W / 2, 27);
    [[52, 0], [W - 52, 0]].forEach(function (src) {
      var cone = ctx.createLinearGradient(src[0], 0, W / 2, 260);
      cone.addColorStop(0, "rgba(255,246,200,.20)"); cone.addColorStop(1, "rgba(255,246,200,0)");
      ctx.fillStyle = cone; ctx.beginPath();
      ctx.moveTo(src[0] - 8, 0); ctx.lineTo(src[0] + 8, 0);
      ctx.lineTo(W / 2 + 130, 270); ctx.lineTo(W / 2 - 130, 270); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(src[0], 6, 5, 0, Math.PI * 2); ctx.fillStyle = "#fff3c4"; ctx.fill();
    });
  }
  function drawRink() {
    var ice = ctx.createLinearGradient(0, 0, W, H);
    ice.addColorStop(0, "#eef7fe"); ice.addColorStop(0.45, "#d9edfb"); ice.addColorStop(1, "#bcdcf4");
    ctx.fillStyle = ice; ctx.fillRect(-8, -8, W + 16, H + 16);
    drawArena();
    /* Perspective shading: sheet narrows toward the house, edges darken. */
    var vig = ctx.createLinearGradient(0, 0, W, 0);
    vig.addColorStop(0, "rgba(18,63,107,.20)"); vig.addColorStop(0.16, "rgba(18,63,107,0)");
    vig.addColorStop(0.84, "rgba(18,63,107,0)"); vig.addColorStop(1, "rgba(18,63,107,.20)");
    ctx.fillStyle = vig; ctx.fillRect(0, 30, W, H - 30);
    /* Faint centre-ice logo, broadcast style. */
    ctx.save(); ctx.translate(W / 2, 356); ctx.rotate(-0.0);
    ctx.font = "900 25px sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(47,127,208,.13)"; ctx.fillText("CURLING DUEL", 0, 0);
    ctx.font = "800 10px sans-serif"; ctx.fillStyle = "rgba(229,72,77,.20)";
    ctx.fillText("🐍 VIPERS  vs  BLIZZARD ❄️", 0, 17); ctx.restore();
    /* Polished-ice reflection: slow diagonal sheen bands sweeping the
       sheet, like arena lights on fresh ice. Subtle, keeps rings clear. */
    var sheenX = ((performance.now() / 90) % (W + 420)) - 210;
    var sheen = ctx.createLinearGradient(sheenX - 130, 0, sheenX + 130, H);
    sheen.addColorStop(0, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,.20)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen; ctx.fillRect(-8, -8, W + 16, H + 16);
    var sheen2 = ctx.createLinearGradient(W - sheenX - 70, 0, W - sheenX + 70, H);
    sheen2.addColorStop(0, "rgba(160,215,255,0)");
    sheen2.addColorStop(0.5, "rgba(160,215,255,.13)");
    sheen2.addColorStop(1, "rgba(160,215,255,0)");
    ctx.fillStyle = sheen2; ctx.fillRect(-8, -8, W + 16, H + 16);
    speckles.forEach(function (s) {
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255," + s.a + ")"; ctx.fill();
    });
    ctx.lineCap = "round";
    scratches.forEach(function (s) {
      ctx.beginPath(); ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.sin(s.ang) * s.l, s.y + Math.cos(s.ang) * s.l);
      ctx.strokeStyle = "rgba(130,175,220," + s.a + ")"; ctx.lineWidth = 1; ctx.stroke();
    });
    /* Boards with aurora trim — the rink's signature look. */
    var board = ctx.createLinearGradient(0, 0, 0, H);
    board.addColorStop(0, "#123f6b"); board.addColorStop(0.5, "#0d5e63"); board.addColorStop(1, "#123f6b");
    ctx.fillStyle = board; ctx.fillRect(0, 0, 8, H); ctx.fillRect(W - 8, 0, 8, H);
    ctx.fillStyle = "rgba(255,209,102,.95)"; ctx.fillRect(8, 0, 2, H); ctx.fillRect(W - 10, 0, 2, H);
    /* Original ad boards along both sides (readable in stills). */
    ctx.save(); ctx.font = "900 10px sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.translate(4.5, H / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillText("SWEEP HARD · DRAW SOFT · HAMMER LAST", 0, 3); ctx.restore();
    ctx.save(); ctx.font = "900 10px sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,209,102,.95)";
    ctx.translate(W - 4.5, H / 2); ctx.rotate(Math.PI / 2);
    ctx.fillText("RED VIPERS vs BLUE BLIZZARD", 0, 3); ctx.restore();

    /* Lines + labels, like a real sheet. */
    ctx.strokeStyle = "rgba(90,140,190,.4)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    ctx.strokeStyle = "rgba(90,140,190,.35)";
    ctx.beginPath(); ctx.moveTo(10, HOUSE.y); ctx.lineTo(W - 10, HOUSE.y); ctx.stroke();        // tee line
    ctx.beginPath(); ctx.moveTo(10, HOUSE.y + 152); ctx.lineTo(W - 10, HOUSE.y + 152); ctx.stroke(); // hog line
    ctx.fillStyle = "rgba(25,65,105,.62)"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "left";
    ctx.fillText("TEE LINE", 14, HOUSE.y - 5);
    ctx.fillText("HOG LINE", 14, HOUSE.y + 147);
    ctx.textAlign = "right";
    ctx.fillText("THE HOUSE", W - 14, HOUSE.y - 104);

    /* House halo: warm pulsing glow so the target reads instantly. */
    var haloPulse = 0.16 + 0.05 * Math.sin(performance.now() / 640);
    var halo = ctx.createRadialGradient(HOUSE.x, HOUSE.y, 30, HOUSE.x, HOUSE.y, 148);
    halo.addColorStop(0, "rgba(255,209,102," + (haloPulse + 0.10) + ")");
    halo.addColorStop(0.72, "rgba(255,209,102," + haloPulse + ")");
    halo.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 148, 0, Math.PI * 2); ctx.fill();

    /* The house: four rings, points labelled. */
    ctx.save();
    ctx.shadowColor = "rgba(40,90,140,.35)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    RINK.RINGS.forEach(function (ring) {
      ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
      var rg = ctx.createRadialGradient(HOUSE.x - 24, HOUSE.y - 28, 10, HOUSE.x, HOUSE.y, ring.r);
      rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.18, ring.color); rg.addColorStop(1, ring.color);
      ctx.fillStyle = rg; ctx.fill();
    });
    ctx.restore();
    RINK.RINGS.forEach(function (ring) {
      ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(70,110,150,.55)"; ctx.lineWidth = 1.6; ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#e5484d"; ctx.fill();
    ctx.fillStyle = "rgba(25,65,105,.85)"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("1", HOUSE.x, HOUSE.y - 86); ctx.fillText("2", HOUSE.x, HOUSE.y - 58);
    ctx.fillText("3", HOUSE.x, HOUSE.y - 32); ctx.fillText("5", HOUSE.x, HOUSE.y + 17);
    ctx.font = "bold 9.5px sans-serif"; ctx.fillStyle = "rgba(25,65,105,.6)";
    ctx.fillText("BUTTON", HOUSE.x, HOUSE.y + 34);

    /* Hack (delivery point). */
    ctx.strokeStyle = "rgba(90,140,190,.65)"; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(RINK.HACK.x, RINK.HACK.y, R + 10, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "rgba(25,65,105,.62)"; ctx.font = "bold 10px sans-serif";
    ctx.fillText("HACK", RINK.HACK.x, RINK.HACK.y + R + 24);
  }

  /* Polished brush streaks + faint slide path: sweeping must READ in a still. */
  function drawTrails() {
    G.slidePath.forEach(function (p, idx) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(70,130,190," + (0.10 + 0.25 * idx / Math.max(1, G.slidePath.length)) + ")";
      ctx.fill();
    });
    G.brushTrail.forEach(function (t) {
      var wdt = 15;
      ctx.beginPath();
      ctx.moveTo(t.x - t.px * wdt, t.y - t.py * wdt);
      ctx.lineTo(t.x + t.px * wdt, t.y + t.py * wdt);
      ctx.strokeStyle = "rgba(255,255,255," + (0.55 * t.life) + ")";
      ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(t.x - t.px * wdt, t.y - t.py * wdt);
      ctx.lineTo(t.x + t.px * wdt, t.y + t.py * wdt);
      ctx.strokeStyle = (t.owner === "P" ? "rgba(255,159,28," : "rgba(80,170,255,") + (0.5 * t.life) + ")";
      ctx.lineWidth = 2.4; ctx.stroke();
    });
  }

  function drawAimGuide(spin) {
    if (!G.aiming || !G.cur || G.phase !== "aim" || G.turn !== "P") return;
    var pull = Math.hypot(G.aiming.dx, G.aiming.dy);
    if (pull <= 10) return;
    var v = Curling.aimVelocity(G.aiming);
    var pv = Curling.previewPath(v.vx, v.vy, spin);
    pv.pts.forEach(function (p, idx) {
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, 3.6 - idx * 0.06), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,140,0," + Math.max(0.15, 0.75 - idx * 0.02) + ")"; ctx.fill();
    });
    ctx.beginPath(); ctx.arc(pv.end[0], pv.end[1], R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,120,0,.9)"; ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
    var pp = Curling.pointsAt(pv.end[0], pv.end[1]);
    ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
    if (pp > 0) { ctx.fillStyle = "#e5484d"; ctx.fillText("DRAW +" + pp, pv.end[0], pv.end[1] - R - 8); }
    else if (v.power > 0.55) { ctx.fillStyle = "#c25700"; ctx.fillText("TAKE-OUT WEIGHT", pv.end[0], pv.end[1] - R - 8); }
  }

  /* Motion ghosts + particles + floating score labels (effects.js state). */
  function drawGhosts() {
    var fx = Curling.effects;
    if (!fx) return;
    fx.ghosts.forEach(function (g) {
      ctx.save();
      ctx.globalAlpha = 0.16 * Math.max(0, g.life);
      ctx.beginPath(); ctx.arc(g.x, g.y, R, 0, Math.PI * 2);
      ctx.fillStyle = g.owner === "P" ? "#e5484d" : "#2f7fd0"; ctx.fill();
      ctx.globalAlpha = 0.30 * Math.max(0, g.life);
      ctx.beginPath(); ctx.arc(g.x, g.y, R * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff"; ctx.fill();
      ctx.restore();
    });
  }
  function drawParticles() {
    var fx = Curling.effects;
    if (!fx) return;
    fx.particles.forEach(function (p) {
      var fade = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color; ctx.fill();
      ctx.restore();
    });
    (fx.rings || []).forEach(function (r) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - r.life / 0.9);
      ctx.beginPath(); ctx.arc(r.x, r.y, 18 + r.life * 62, 0, Math.PI * 2);
      ctx.strokeStyle = r.owner === "P" ? "#e5484d" : "#2f7fd0"; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(r.x, r.y, 12 + r.life * 40, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    });
    fx.labels.forEach(function (l) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - l.life / 1.25);
      ctx.font = "900 26px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.strokeText(l.text, l.x, l.y);
      ctx.fillStyle = l.color; ctx.fillText(l.text, l.x, l.y);
      ctx.restore();
    });
  }

  /* Pulsing ring on the suggested target stone / spot. */
  function drawStrategyTarget() {
    if ((G.phase !== "aim" && G.phase !== "demo") || G.turn !== "P" || !G.strategy || !G.strategy.target) return;
    var t = G.strategy.target;
    var pulse = 1 + Math.sin(performance.now() / 260) * 0.1;
    ctx.beginPath(); ctx.arc(t.x, t.y, (R + 9) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,209,102,.95)"; ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#8a5a00"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("🎯 " + G.strategy.kind, t.x, t.y - R - 16);
  }

  /* Weight meter with labelled draw / take-out zones. */
  function drawWeightMeter() {
    if (!G.aiming || G.phase !== "aim" || G.turn !== "P") return;
    var power = Curling.aimVelocity(G.aiming).power;
    var bx = W - 36, by = H - 268, bh = 196, bw = 16;
    ctx.save();
    ctx.fillStyle = "rgba(10,40,70,.62)"; ctx.fillRect(bx - 6, by - 28, bw + 12, bh + 56);
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("WEIGHT", bx + bw / 2, by - 14);
    ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "rgba(47,191,113,.6)";                       // draw zone 28–44%
    ctx.fillRect(bx, by + bh * (1 - 0.44), bw, bh * 0.16);
    ctx.fillStyle = "rgba(229,72,77,.5)";                        // take-out zone 58–88%
    ctx.fillRect(bx, by + bh * (1 - 0.88), bw, bh * 0.30);
    ctx.fillStyle = power > 0.85 ? "#e5484d" : power > 0.55 ? "#ff9f1c" : "#2fbf71";
    ctx.fillRect(bx, by + bh * (1 - power), bw, bh * power);
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif";
    ctx.fillText(Math.round(power * 100) + "%", bx + bw / 2, by + bh + 18);
    /* Giant weight readout — readable even in a shrunk contact sheet. */
    ctx.font = "900 40px sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(8,42,72,.85)";
    var wtxt = Math.round(power * 100) + "%";
    ctx.strokeText(wtxt, W / 2, 74);
    ctx.fillStyle = power > 0.85 ? "#ff6b6b" : power > 0.55 ? "#ffb340" : "#2fbf71";
    ctx.fillText(wtxt, W / 2, 74);
    ctx.font = "900 12px sans-serif"; ctx.fillStyle = "#08304f";
    ctx.fillText(power >= 0.28 && power <= 0.44 ? "DRAW WEIGHT" : power > 0.55 ? "TAKE-OUT WEIGHT" : "WEIGHT", W / 2, 92);
    ctx.font = "bold 8.5px sans-serif"; ctx.textAlign = "right";
    ctx.fillText("TAKE-OUT", bx - 9, by + bh * (1 - 0.73));
    ctx.fillText("DRAW", bx - 9, by + bh * (1 - 0.36));
    ctx.restore();
  }

  function drawSweeping() {
    if (!G.sweeping || !G.cur || G.phase !== "moving") return;
    var s = G.cur;
    ctx.font = "30px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("🧹", s.x + 30, s.y + 12);
    ctx.fillText("🧹", s.x - 30, s.y + 12);
    for (var k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.arc(s.x + (Math.random() - 0.5) * 52, s.y + 16 + Math.random() * 18, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fill();
    }
    ctx.font = "bold 16px sans-serif";
    ctx.fillStyle = "#c25700";
    ctx.fillText("SWEEPING!", s.x, s.y - R - 14);
  }

  Curling.draw = function (spin) {
    if (!ctx) return;
    ctx.save();
    if (G.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
      G.shake *= 0.85;
    }
    drawRink();
    drawTrails();
    drawGhosts();           // ghosts sit under the real stones
    drawStrategyTarget();
    drawAimGuide(spin);
    G.stones.forEach(function (s) { if (!s.out) drawStone(s.x, s.y, s.owner, false, s.angle); });
    if (G.cur && G.phase !== "moving")
      drawStone(G.cur.x, G.cur.y, G.cur.owner,
        (G.phase === "aim" || G.phase === "demo") && G.turn === "P", G.cur.angle);
    drawSweeping();
    drawParticles();        // bursts + labels pop over the stones
    drawStoneRacks();
    drawWeightMeter();
    /* Turn-change banner: fades over ~1.1s, still-readable mid-fade. */
    if (G.turnFlash > 0) {
      var a = Math.min(1, G.turnFlash / 0.7);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(8,42,72,.78)";
      var bw2 = 252; ctx.fillRect((W - bw2) / 2, 238, bw2, 46);
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2;
      ctx.strokeRect((W - bw2) / 2, 238, bw2, 46);
      ctx.font = "900 21px sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#ffd166";
      ctx.fillText(G.turnFlashText, W / 2, 268);
      ctx.restore();
    }
    ctx.restore();
  };
})();
