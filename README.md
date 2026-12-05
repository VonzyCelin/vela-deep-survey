# vela-deep-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/VonzyCelin/vela-deep-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/VonzyCelin/vela-deep-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**VELA — Deep Survey of the Kestrel Reach.** You are the survey pilot of the starship *Vela*, mapping an uncharted star system before the mission window closes. Fly with thrust and drift, scan seven planets and three anomalies, mind your fuel and hull, dodge asteroid strikes, solar flares and raider skiffs — then bring the data home to Haven Relay and dock to complete the mission.

A complete, original 2D space-exploration game that plays offline in a desktop browser from its own static files: no build step, no network requests, no libraries. All art is drawn in code on a canvas; all sound is synthesized with WebAudio.

## How it plays

- **WASD / arrow keys** — thrust (the ship drifts; space has drag, not brakes)
- **Shift** — boost: twice the thrust, four times the fuel
- **E** — scan a planet or anomaly in range; hold still until the scan ring closes
- **Click** — set an autopilot course to that point in space
- **P** — pause · **H** — help · **M** — mute · **R** — rescue tug when out of fuel / fly again after the mission ends

Chart all 10 sites, sell the survey data at Haven Relay (docking also refuels and repairs), and finish before the 12-sol clock runs out. Skim the star Kestrel to scoop free fuel — if you dare the flares.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static file server. Node 22 or later is all you need; there is nothing to install.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/` (one file per job: `config`, `world`, `ship`, `input`, `audio`, `log`, `game`, `render`, `shots`, `main`)
- `screenshots/` — 4 screenshots taken from the game's own code (`?shot=start|play|survey|end`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged
- `serve.ts` — a tiny static server for local play-testing

## Entered on make.fun

Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
