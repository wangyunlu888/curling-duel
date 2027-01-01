# Curling Duel — RED VIPERS vs BLUE BLIZZARD (make.fun entry)

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/wangyunlu888/curling-duel/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/wangyunlu888/curling-duel/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete top-down curling game in a floodlit arena: crowd, light cones,
original ad boards, broadcast scoreboard. You (🐍 RED VIPERS) vs the AI
(❄️ BLUE BLIZZARD) — 4 stones each, hammer (last-stone) advantage,
draw / take-out / guard strategy, visible sweeping with a polished
brush trail. Opens on a cover scene — a live mid-end standoff rendered
by the game itself (END 2/3, 9:8, hammer stone ready) — with mode select.

## Modes (depth)

- **PLAY MATCH** — 3-end duel, AI level Easy/Normal/Hard.
- **🏆 TOURNAMENT** — ladder of 4 named AI skips (Rookie Rink → Club
  Captain → National Ace → World Champion), difficulty/ends ramp,
  progress persists.
- **🎯 CHALLENGES** — 3 skill tests with star ratings: Button Draw
  (one stone, 3+), Take-Out Clear (knock both blue counters out),
  Guard & Hold (bury a counter behind your guard).

## Feel

Pull-back delivery with dotted aim preview, giant weight readout with
DRAW / TAKE-OUT zones, ◀ ▶ fine-aim trim (0.4° taps), curl slider,
hold-to-sweep (farther + straighter, brush trail stays on the ice),
score rings/confetti, collision sparks, turn banners, synth SFX.

## Structure (single responsibility per file)

- `game/index.html` — shell: team scoreboard (END, HAMMER, totals,
  this-end, stones left), strategy banner, cover + mode select, controls
- `game/css/style.css` — broadcast styling, badges, one-screen mobile fit
- `game/js/state.js` — rink geometry, match state, scoring, team identities
- `game/js/physics.js` — sliding, curl, sweeping, collisions, aim preview
- `game/js/ai.js` — AI shot selection (draw/take-out/guard) + strategy hints
- `game/js/modes.js` — tournament ladder + 3 skill challenges + judging
- `game/js/effects.js` — score particles/rings, sparks, motion ghosts
- `game/js/demo.js` — cover/attract scene: mid-end standoff, sweep line
- `game/js/render.js` — arena + rink drawing, brush trail, weight meter
- `game/js/audio.js` — WebAudio-synthesised sound effects (no audio files)
- `game/js/main.js` — game flow (modes, ends, hammer, turns), input, HUD
- `tools/build-single-file.js` — inlines `game/` into one preview HTML

Fully static: no network references, no external assets, no build step
needed to play `game/index.html`.

## Rules implemented

- Alternate deliveries; hammer throws the last stone of the end.
- End loser gets hammer next end; a blank end (0–0) keeps hammer.
- Rings score 1 / 2 / 3 / 5 (button). Live this-end score on the board.
- Sweeping cuts friction and curl: the stone runs farther and straighter,
  leaving a visible polished brush trail on the ice.
- Heavy weight = take-out: stone-on-stone collision drives targets out
  through the back board (no bounce-back into the house).
