/* audio.js — WEBAUDIO SYNTH SFX (no audio files, zero network)
   Delivery whoosh, sweep polish, stone clack, score/win/lose stingers. */
"use strict";
var Curling = window.Curling || (window.Curling = {});

(function () {
  var AC = null;
  function ctx() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
    if (AC && AC.state === "suspended") AC.resume();
    return AC;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (Curling.G.muted) return;
    var ac = ctx(); if (!ac) return;
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (Curling.G.muted) return;
    var ac = ctx(); if (!ac) return;
    var n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ac.createBufferSource(); src.buffer = buf;
    var f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq || 900; f.Q.value = 0.8;
    var g = ac.createGain(); g.gain.value = vol || 0.2;
    src.connect(f).connect(g).connect(ac.destination); src.start();
  }

  Curling.sfx = {
    unlock: function () { ctx(); },
    deliver: function () { noise(0.35, 0.25, 600); tone(220, 0.25, "sine", 0.05, 90); },
    sweep:   function () { noise(0.12, 0.07, 3200); },
    clack:   function (v) { noise(0.07, Math.min(0.5, 0.12 + v / 500), 2400); tone(1500, 0.06, "triangle", Math.min(0.25, 0.05 + v / 900)); },
    wall:    function () { noise(0.08, 0.12, 500); },
    score:   function (p) { [523, 659, 784, 1047].slice(0, 2 + Math.min(2, p)).forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, "sine", 0.14); }, i * 90); }); },
    win:     function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, "triangle", 0.16); }, i * 130); }); },
    lose:    function () { [392, 330, 262].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, "sine", 0.13); }, i * 160); }); }
  };
})();
