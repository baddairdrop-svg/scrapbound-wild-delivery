# SCRAPBOUND: WILD DELIVERY

![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/baddairdrop-svg/scrapbound-wild-delivery/rank.svg)
![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/baddairdrop-svg/scrapbound-wild-delivery/reward.svg)

SCRAPBOUND: WILD DELIVERY is an original vehicle-building physics sandbox game for [make.fun's best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). It runs offline in a desktop browser from its own static files, with no build step and no network request. You are the scrapyard courier Pip: bolt together a wild delivery machine from wood, steel, wheels, balloons, rockets and propellers, load the cargo crate, then drive, fly, float or crash your way to the delivery flag — then rebuild it better.

## What it does

- **Build, test, crash, improve, deliver** — a grid builder with 18 working parts (blocks, planks, beams, three wheels, balloon, rocket, propeller, wing, spring/hinge/rope links, cargo crate, TNT barrel, weight, float), each with its own mass, cost and behaviour. Motors drive, rockets thrust, balloons lift, wings glide, floats bob, TNT chains.
- **Real vehicle physics** — gravity, momentum, friction, torque through constraints, buoyancy, air drag and structural breakage. A rear-heavy machine flips, a weak frame snaps, a balloon rig drifts — construction choices change the drive.
- **Six deliveries + Free Build** — Green Hills, Rocky Canyon and Scrap Islands, each with a budget, a flag and three stars (delivered, thrifty, cargo intact), plus an unlimited-budget yard for pure experiments. Every level has several working solutions.
- **Editor that respects your time** — drag or click to place, grid snap, rotate, auto-snap connections, multi-select, duplicate, undo/redo, save/load blueprints, slow motion and a following camera for the test run.
- **Bright cartoon world** — layered hills, canyon rock and island water with textured wood and steel, dust, splinters, smoke, splashes and delivery confetti, plus procedural sound with no audio files.

Stars, unlocks and blueprints are kept in the browser (localStorage when available).

## Controls

- Mouse: pick a part in the left palette, click the yard to place, drag parts to move them, right-click to erase. On-screen drive buttons appear in test mode.
- Keys 1–9, 0 pick parts; R/Q rotate; Space toggles Build/Test; A/D or arrows drive; W thrusts; S brakes; L slow motion; P pause; Z undo, Y redo; C clears; N next level; M mute; H help; Esc menu.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the playable game: `index.html` plus `src/config.js`, `src/rng.js`, `src/physics.js` (Verlet core), `src/parts.js` (part factory), `src/terrain.js` (levels), `src/editor.js` (builder), `src/game.js` (rules and scoring), `src/render.js` (cartoon world and UI), `src/audio.js` (procedural sound), `src/input.js`, `src/shots.js` (screenshot scenes) and `src/main.js` (the loop)
- `main.ts` — Node 22 hand-in program using `vendor/makefun-game.ts`
- `screenshots/` — genuine renders of the game (cover, builder, crash, result)
- `serve.ts` — tiny local static server for `game/`
- `shots.json` — the screenshot scenes behind `?shot=cover|builder|crash|result`

## License

MIT — see `LICENSE`.
