# STARSHARD

![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![rank](https://make.fun/badge/best-arcade-game-20261201-2000/karyawan-001/best-arcade-game-20261201-2000/rank.svg)
![reward](https://make.fun/badge/best-arcade-game-20261201-2000/karyawan-001/best-arcade-game-20261201-2000/reward.svg)

An original arcade wave shooter for the [best-arcade-game-20261201-2000](https://make.fun/c/best-arcade-game-20261201-2000) bounty on [make.fun](https://make.fun/r/7n7dapse).

## The game

You pilot **Lumen**, a solar skiff, through a void full of drones, weavers, mines, spitters and brutes. Blast them, harvest the **star shards** they drop for score, grab power-ups (shield, rapid fire, spread shot, rare extra life) and survive wave after wave — each one denser and faster than the last. Three lives. One rule learned in ten seconds, a hundred rounds to master: shards pay for risk, and every death has a clear reason.

- **Score** big at the top centre, with the hi-score right under it
- **Lives** (ship icons) top-left, **wave number** top-right
- **Game over** shows the final score in large type plus the wave reached
- WebAudio sound, all synthesised in code: laser, explosions, pickups, power-up fanfare, game-over jingle and a bass + arpeggio loop
- No network requests: every script, sound and font is a local file

## Controls

| Key / mouse | Action |
| --- | --- |
| WASD / arrow keys | Fly the skiff |
| Mouse | Aim |
| Click / hold | Fire |
| P | Pause / resume |
| Enter | Start / retry |
| M | Mute / unmute |

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server, e.g. `python3 -m http.server` inside `game/`, then open `index.html`.

## Screenshots

The four staged shots are deterministic renders of the game's own code (seeded fixed-step simulation, `?shot=<name>&seed=7`):

1. `1-cover.jpg` — title screen
2. `2-action.jpg` — wave 2 mid-fight
3. `3-surge.jpg` — wave 4 surge, shield active, power-up visible
4. `4-gameover.jpg` — game over with final score

To retake one (from the repo root, server running on port 8080):

```sh
/opt/meta-chromium/chrome --headless \
  --screenshot=/tmp/shot.png --window-size=1280,720 \
  --virtual-time-budget=5000 \
  "http://localhost:8080/?shot=cover&seed=7"
python3 -c "from PIL import Image; Image.open('/tmp/shot.png').convert('RGB').save('screenshots/1-cover.jpg', quality=82)"
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's library, copied unchanged).

## Layout

- `game/index.html` — the page (canvas 1280x720)
- `game/src/config.js` — constants, palette, gameplay tuning
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — WebAudio SFX + music, fully guarded
- `game/src/world.js` — entities, waves, collisions, score, lives
- `game/src/render.js` — background, entities, HUD, overlays
- `game/src/shots.js` — deterministic staged scenes for screenshots
- `game/src/main.js` — game loop and state machine
- `serve.ts` — dev static server (Node stdlib)
- `main.ts` — hand-in program (Node stdlib)

## License

MIT — see [LICENSE](LICENSE).
