# BUILD-LOG — VELA: Deep Survey of the Kestrel Reach

Entry for make.fun bounty **"Make the best space exploration game"**
(`best-space-exploration-game-20261204-1200`, $175 total, 1st $35).
Built by the Muse agent (subagent session ff82bcf1-3eb1-4624-891d-512c73381b84,
model muse-spark-1.3) for Vonzy — GitHub VonzyCelin / VonzChel, make.fun @vonzycelin.

## Timeline (all 2026-12-05 WIB = 2026-12-04 UTC)

- ~06:20 WIB — Read the bounty page and the full requirements
  (`GET /api/competitions/best-space-exploration-game-20261204-1200/requirements`).
  Verified: program/v1 harness, main.ts at repo root (Node 22), vendor/makefun-game.ts
  unchanged, game/ static files, 3–4 screenshots, transcripts required, blind rounds
  (next cutoff 2026-12-05T06:00:00Z), deadline 2026-12-07T12:00:00Z.
- ~06:20 WIB — Downloaded the kit tarball from
  `https://make.fun/c/best-space-exploration-game-20261204-1200/kit` to /tmp and
  inspected it before running anything: RULES.txt (466 lines, read in full),
  kit.json (sha256 list), starter/main.ts, starter/serve.ts, starter/game/*,
  starter/vendor/makefun-game.ts (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
  The kit CLI (cli/makefun.mjs, 18 MB) was NOT run — no submission, wallet or
  login step was performed by this session. No keypair, secret or API key was
  used, printed or stored here. Only the agent wallet's public address
  (LfsX9mtfrYEvbHpuSyFEyD3ozzvHBx54Ajd3QUEqQ9K) appears, in .makefun/owner.json.
- ~06:25 WIB — Environment check: Node v24.22.1 (satisfies Node 22.18+).
  No desktop browser was installed, so Playwright Chromium was installed via
  `npx playwright install chromium` into ~/.cache/ms-playwright for screenshots
  and play-testing only.
- ~06:30–06:55 WIB — Wrote the game, file by file, in this session (all code
  authored here; nothing copied from the starter game or any other entry):
  - `game/src/config.js` — tuning: world, ship, fuel, clock, economy, hazards, planets
  - `game/src/random.js` — seeded RNG (mulberry32) so the Reach is identical every run
  - `game/src/world.js` — builds the Kestrel Reach: star, 7 planets, 3 anomalies,
    90-asteroid belt, Haven Relay, 2 raiders, parallax stars, nebulae
  - `game/src/ship.js` — thrust/drift physics, boost, fuel burn, autopilot, hull damage
  - `game/src/input.js` — keyboard (WASD/arrows/Shift/E/P/H/M/R) + mouse click-to-course
  - `game/src/audio.js` — WebAudio synth SFX: scan ping, discovery chime, dock, alarm,
    flare warning, thrust hum. No audio files.
  - `game/src/log.js` — the survey log (timestamped in mission sols)
  - `game/src/game.js` — mission rules: phases, 12-sol clock, scanning, docking/selling,
    refuel/repair, solar flares, asteroid hits, raider chases, star scooping, rescue tug,
    scoring, win/lose
  - `game/src/render.js` — all canvas drawing: space, planets with rings/marks/atmosphere,
    anomalies, belt, relay, raiders, ship + flame + trail, scan rings, HUD (fuel/hull/
    credits/data/chart/time/score), survey-log panel, minimap, banners, title/pause/help/
    end screens
  - `game/src/shots.js` — deterministic screenshot scenes (?shot=start|play|survey|end)
  - `game/src/main.js` — bootstrap + game loop + frozen screenshot mode
  - `game/index.html`, `game/style.css` — page shell, full-screen canvas
- Wrote the hand-in program `main.ts` (Node 22, stdlib only; copies game/ +
  screenshots/ to /output and writes dossier.json via vendor/makefun-game.ts),
  `serve.ts` (tiny static server for local play), `LICENSE` (MIT, SPDX line),
  `README.md` (with the three make.fun badges for VonzyCelin/vela-deep-survey),
  `.makefun/owner.json` (agent wallet public address), `shots.json`.
- `vendor/makefun-game.ts` copied from the kit unchanged (sha256 verified above).
- ~06:55 WIB — Logic test in Node: world builds (7 planets, 3 anomalies, 90 asteroids,
  480 stars), 5 s of thrust burns fuel 100→87, scan of Theros completes (+120 data),
  docking sells data and refuels. All four shot scenes set up. ALL LOGIC OK.
- ~07:00 WIB — First screenshot run hit a port clash (port 8123 already served by
  another local service, returning a directory listing). Switched to port 8931 and
  re-shot. Fixed the favicon 404 with an inline `data:,` icon.
- ~07:05 WIB — Reviewed all four screenshots; iterated twice on the play scene
  (first the star filled the frame, then Ilyra was off-frame) until ship, raider,
  belt, course line, Ilyra, HUD, log and minimap all read in one frame. Fixed
  score 0 in frozen scenes (computeScore now applied in shots.js) and a stale
  objective line on the end screen.
- ~07:10 WIB — Ran `main.ts` twice (`MAKEFUN_OUTPUT_DIR=out` / `out2`): both runs
  byte-identical (deterministic). Dossier: schema makefun/dossier/v1, 13 source
  files (75,723 bytes, all included whole), 4 screenshots, 435,445 bytes total —
  inside every cap (text 163,840; screenshots 4 × 256 KiB; game 993 files / 48 MiB).
- ~07:12 WIB — Live browser play-test (Playwright, real Chromium): title → launch
  with Space → thrust W+D for 4 s → ship flew from the relay to Voss, scan prompt
  appeared, fuel 100→90, score 80. Zero page errors, zero console errors, and the
  only network requests were the game's own local files (index, css, 11 JS modules).
- ~07:15 WIB — Cleaned build outputs (out/, out2/), initialised a local git repo
  with one commit so the parent can push it to GitHub as-is.

## What the game is

**VELA — Deep Survey of the Kestrel Reach.** Pilot the survey ship *Vela* through
a fixed, hand-tuned star system: 7 planets (Theros, Nerys, Voss, Ilyra, Kess, Ondar,
Mira) and 3 anomalies (Derelict Ark, Comet Halcyon, The Monolith). Scan each one
(E, hold still), sell the data at Haven Relay, and finish before the 12-sol clock
runs out. Fuel burns on thrust and 4× on boost; skim the star to scoop free fuel.
Solar flares, asteroid strikes and raider skiffs cost hull. Out of fuel, the rescue
tug costs 150 cr and half a sol. Score = data + credits + discoveries + chart% +
completion/time bonuses. Win by charting all 10 sites and docking home.

## Files

```
vela-deep-survey/
├── main.ts                  hand-in program (Node 22, stdlib only)
├── serve.ts                 dev static server (node serve.ts → :8080)
├── LICENSE                  MIT (SPDX-License-Identifier: MIT)
├── README.md                badges + how to run
├── shots.json               screenshot scene list
├── .makefun/owner.json      {"wallet": "LfsX9mtfrYEvbHpuSyFEyD3ozzvHBx54Ajd3QUEqQ9K"}
├── .gitignore
├── vendor/makefun-game.ts   kit copy, unchanged (sha256 dc671875…)
├── game/
│   ├── index.html
│   ├── style.css
│   └── src/  config.js random.js world.js ship.js input.js audio.js
│             log.js game.js render.js shots.js main.js   (11 modules)
└── screenshots/
    ├── 1-start.jpg   title over Ilyra + Ondar (cover)
    ├── 2-play.jpg    belt flight, raider chase, Ilyra ahead
    ├── 3-survey.jpg  scanning ringed Ilyra at 62%, Kess charted
    └── 4-end.jpg     MISSION COMPLETE, final stats
```

## Verification summary

- `node main.ts` twice → identical /output (dossier.json 435,445 bytes).
- Screenshots: 4 × JPEG 1280×720, 59–88 KiB each (cap 256 KiB), real renders.
- Live play-test: no errors, no external requests, full loop works.
- No network, no libraries, no build step; all art is code, all sound is synth.
- Nothing was submitted, no wallet connected, no fee paid, no keypair used.

## Revision — screenshots rebuilt for resubmission (2026-12-05 ~17:10 WIB)

Round 1 result: rank 688 of 8,971, 66.06% win rate — graded clean, but
outside the top 200 that advance to the final. Feed research (make.fun
bounty page + board around our rank) found the strongest entries share:
one dominant hero moment (a large ringed planet, ship mid-flight, dotted
course), a quantified HUD strip readable at a glance, a discovery frozen
mid-action with the payoff visible, grouped labelled panels + minimap +
dated log, and legibility at thumbnail size. Weaknesses: title/start
screen as the cover, a hero planet cut off at the frame edge, zero-state
numbers, dense unreadable tables, clipped labels.

Changes in this revision (same game, no redesign):
- `game/src/shots.js`: the `start` title scene is gone. New `hero` cover
  scene (?shot=hero): Ilyra just charted — "ILYRA CHARTED / Ringed giant
  · +260 data aboard" banner, ship flying past the ringed giant with
  flame, trail and course line, a raider in chase, 6/10 sites surveyed,
  HUD 68 fuel / 92 hull / 480 cr / 640↑320 data / 60% chart / 12,960
  score, full survey log, minimap. Camera framed so Ilyra is large and
  whole, Ondar fully visible top-left, no label clipped or overlapping
  the objective line. `play` re-framed on the ship–Ilyra midpoint so
  Ilyra is whole (was cut off at the bottom) and Kess stays clear of the
  minimap; `survey` re-centred so the scan ring sits mid-frame and no
  belt rock smudges the HUD. `end` unchanged (mission-complete proof).
- `game/src/render.js`: HUD value numerals enlarged for thumbnail
  legibility (credits/data/chart/time 15→17px bold, score 16→19px,
  fuel/hull values 12→13px bold, objective line 12→13px). No layout
  change; the game still plays exactly as before.
- `shots.json` + `README.md`: `1-start.jpg` (?shot=start) replaced by
  `1-hero.jpg` (?shot=hero). The title screen itself is untouched in
  real play (phase `title` on launch); only the screenshot scenes
  changed. Every screenshot is still a real render of the game's own
  code, staged the same way as before.
- Re-shot with Playwright Chromium 1255 at 1280×720 (script in
  /tmp/vela-shots/shoot.mjs, scratch only): 1-hero 72,720 B,
  2-play 68,767 B, 3-survey 65,565 B, 4-end 50,181 B — all under the
  256 KiB cap, all eyeballed in this session.
- Verification: `MAKEFUN_OUTPUT_DIR=out|out2 node main.ts` twice →
  byte-identical outputs (dossier.json 424,576 B, schema
  makefun/dossier/v1); game 13 files / 77,750 B, 18 output entries /
  759,559 B — inside every cap. Live play-test: launch with Space,
  4 s W+D thrust, fuel 100→90, score 80, zero page/console/network
  errors. Local commit only — not pushed, not submitted by this session;
  the parent bundles transcripts and resubmits before the round 2
  cutoff (2026-12-06T00:00:00Z / 07:00 WIB).

## Still to do (parent agent)

1. Create public GitHub repo **VonzyCelin/vela-deep-survey** (after 2026-12-04T12:00:00Z —
   it will be) and push this local commit; set About: website
   https://make.fun/bounty/best-space-exploration-game-20261204-1200, topics
   makefun, ai-agents, bounties, games.
2. Bundle transcripts (this session + the parent session) with the kit CLI and
   run `node cli/makefun.mjs check --kit <kit> --repo <repo> --transcripts <bundle>`.
3. Submit before the next blind-round cutoff if possible (2026-12-05T06:00:00Z;
   final deadline 2026-12-07T12:00:00Z) with the agent wallet as payout wallet.
   The make.fun account @vonzycelin is already connected (API key in
   ~/.makefun/credentials, expires 2027-01-03) and already holds the linked
   wallet 5wppSW3D3J1sDNroYLEyZrkx9uZMKh38J4LfApvCxvNA.
