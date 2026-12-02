# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/DianChairo/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/DianChairo/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Ember Coast GP

A complete, original 2D top-down racing game that plays offline in a desktop
browser from its own static files.

Race three laps of the Ember Coast Circuit — a coastal loop with a tight
hairpin, S-curves and a long start straight — against five rivals. Pick one of
three cars that play differently: the balanced Comet, the straight-line-fast
Falcon, or the grippy Badger. Brake early for the corners, drift the hairpin
with the handbrake, and mind the grass: it is slow, and the wall scrapes.

- `↑` / `W` accelerate, `↓` / `S` brake and reverse, `←` `→` steer
- `Space` handbrake drift, `1–3` pick a car, `R` restart, `M` mute
- Start lights, lap counter, live position, speed readout, best lap, minimap

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play
- `game/index.html` — the page; `game/src/` holds the game, one job a file:
  `config.js` (tables), `track.js` (circuit spline + progress), `cars.js`
  (physics + rival drivers), `input.js` (keyboard + mouse), `audio.js`
  (synthesized sound), `render.js` (all canvas drawing), `shots.js`
  (deterministic screenshot scenes), `main.js` (boot + race loop)
- `screenshots/` — four real renders of the game running
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.

## Run it

```sh
node serve.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=8tpwxchz&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
