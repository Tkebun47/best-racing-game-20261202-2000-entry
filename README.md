# DUSTLINE GP — Ember Ridge Circuit

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Tkebun47/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Tkebun47/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![built with make.fun](https://make.fun/badge/built-with)](https://make.fun/r/85mwn9zn)

An original top-down circuit racer built for the
[make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Three laps of the Ember Ridge Circuit against three AI rivals — brake early
into the Ridge Hairpin, ride the cyan boost pads, and don't get caught in the
grass at Dust Bowl.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No build step, no network requests, no assets — plain
static files plus synthesised WebAudio sound.

- **Arrows / WASD** — drive. **Mouse** — hold the button to steer toward the pointer.
- **P** — pause. **R** — restart from the grid. **M** — mute.
- 3 laps, 8 checkpoints per lap (a lap only counts on a full circuit), lap
  timing, best lap, live position, speed in km/h, boost pads, and a results
  screen with total time and per-lap splits.

## Structure

- `game/src/config.js` — tuning, palette, track shape, named corners
- `game/src/track.js` — the circuit spline, checkpoints, boost pads
- `game/src/car.js` — car physics shared by player and rivals
- `game/src/opponents.js` — AI drivers: racing line, corner braking, rubber band
- `game/src/render.js` — canvas drawing: track, cars, dust, sparks, minimap
- `game/src/hud.js` — lap/time/position/speed panels and screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised engine, skid and race sounds
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/main.js` — loop and state machine

`main.ts` hands the game in with the vendored make.fun library
(`vendor/makefun-game.ts`, unchanged from the kit).
