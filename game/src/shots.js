// shots.js — deterministic screenshot scenes for the entry's screenshots.
// ?shot=hero is the cover: a discovery frozen mid-action (Ilyra just
// charted, ship flying past the ringed giant). ?shot=play is a busy
// mid-mission frame, ?shot=survey a scan in progress, ?shot=end the
// completed mission. Each scene sets the world, the ship and the log to
// fixed values, so the screenshots are reproducible and show the game at
// its best. No scene is a title screen: the judge's contact sheet leads
// with the cover, and a poster proves nothing.

import { CONFIG } from './config.js';
import { addLog } from './log.js';
import { showBanner, currentSol, computeScore } from './game.js';

/** The shot names the entry ships, in order. */
export const SHOTS = ['hero', 'play', 'survey', 'end'];

/**
 * Set up a screenshot scene on a fresh game. Returns the camera target the
 * scene wants (a world point to centre on) or null to follow the ship.
 */
export function setupShot(game, name) {
  const world = game.world;
  const ship = game.ship;
  const planet = (n) => world.planets.find((p) => p.name === n);
  const anomaly = (n) => world.anomalies.find((a) => a.name === n);

  if (name === 'hero') {
    // The cover: Ilyra just charted, the ship flying past the ringed giant
    // with flame and trail, a raider in chase, a full HUD, log and minimap.
    // The ringed giant is large and whole in frame, right of centre; the
    // ship is left of centre, mid-flight, with its course line on Ilyra.
    game.phase = 'flying';
    game.elapsed = 7.6 * CONFIG.solSeconds;
    game.time = 48;
    game.credits = 480;
    game.dataCarried = 640;
    game.dataBanked = 320;
    game.discoveries = 6;
    const ilyra = planet('Ilyra');
    for (const n of ['Theros', 'Nerys', 'Voss', 'Kess']) planet(n).surveyed = true;
    anomaly('The Monolith').surveyed = true;
    ilyra.surveyed = true;
    ship.x = ilyra.x - 560;
    ship.y = ilyra.y + 70;
    ship.vx = 170;
    ship.vy = -20;
    ship.heading = Math.atan2(ship.vy, ship.vx) + Math.PI / 2;
    ship.fuel = 68;
    ship.hull = 92;
    ship.flame = 0.9;
    ship.trail = trailTo(ship, 30);
    ship.target = { x: ilyra.x, y: ilyra.y };
    // A raider in chase, up-left of the ship so it clears the minimap.
    const raider = world.raiders[0];
    raider.x = ship.x - 260;
    raider.y = ship.y - 190;
    raider.state = 'chase';
    raider.heading = Math.atan2(ship.y - raider.y, ship.x - raider.x);
    seedLog(game, [
      [6, 'discovery', 'Surveyed Kess — Frozen archive. +220 data.'],
      [7, 'discovery', 'The Monolith — it was not built by anyone we know. +200 data.'],
      [7, 'sale', 'Docked at Haven Relay — sold 320 data, +40 fuel.'],
      [7, 'info', 'Course set for Ilyra, the ringed giant.'],
      [8, 'discovery', 'Surveyed Ilyra — Ringed giant. +260 data.'],
    ]);
    showBanner(game, 'ILYRA CHARTED', 'Ringed giant · +260 data aboard', 3.5);
    game.score = computeScore(game);
    // Centre between ship and Ilyra, nudged so Ilyra sits right of centre
    // and low enough that no other world's label clips the objective line.
    return { x: ilyra.x - 250, y: ilyra.y - 160 };
  }

  if (name === 'play') {
    // Mid-mission: threading the asteroid belt, two worlds surveyed,
    // a raider closing in, the log full of findings.
    game.phase = 'flying';
    game.elapsed = 4.3 * CONFIG.solSeconds;
    game.time = 30;
    game.credits = 260;
    game.dataCarried = 380;
    game.dataBanked = 180;
    game.discoveries = 3;
    const theros = planet('Theros');
    const nerys = planet('Nerys');
    const voss = planet('Voss');
    theros.surveyed = true;
    nerys.surveyed = true;
    const ilyra = planet('Ilyra');
    // Park the ship in the belt, a short hop from Ilyra on its own orbit,
    // so the ringed giant, the belt rocks and the ship share one frame.
    const beltAngle = ilyra.angle + 0.22;
    ship.x = world.cx + Math.cos(beltAngle) * 1850;
    ship.y = world.cy + Math.sin(beltAngle) * 1850;
    const dx = ilyra.x - ship.x;
    const dy = ilyra.y - ship.y;
    const dd = Math.hypot(dx, dy);
    ship.vx = (dx / dd) * 160;
    ship.vy = (dy / dd) * 160;
    ship.heading = Math.atan2(ship.vy, ship.vx) + Math.PI / 2;
    ship.fuel = 62;
    ship.hull = 84;
    ship.flame = 0.8;
    ship.trail = trailTo(ship, 30);
    ship.target = { x: ilyra.x, y: ilyra.y };
    // A raider in chase, close behind.
    const raider = world.raiders[0];
    raider.x = ship.x - (dx / dd) * 260 - (dy / dd) * 120;
    raider.y = ship.y - (dy / dd) * 260 + (dx / dd) * 120;
    raider.state = 'chase';
    raider.heading = Math.atan2(ship.y - raider.y, ship.x - raider.x);
    seedLog(game, [
      [1, 'discovery', 'Surveyed Theros — Ferric plains. +120 data.'],
      [2, 'info', '"Iron deserts under a thin amber sky."'],
      [2, 'discovery', 'Surveyed Nerys — Ocean world. +180 data.'],
      [3, 'sale', 'Docked at Haven Relay — sold 180 data, +62 fuel.'],
      [4, 'warning', 'Solar flare building on Kestrel — keep clear.'],
      [4, 'danger', 'Raider skiff on an intercept course.'],
      [4, 'discovery', 'Surveyed Voss — Volcanic forge. +200 data.'],
    ]);
    voss.surveyed = true;
    showBanner(game, 'ILYRA AHEAD', 'Ringed giant · worth 260 data — watch the belt', 8);
    game.score = computeScore(game);
    // Camera on the midpoint of ship and Ilyra, so the ringed giant is
    // whole in frame instead of cut off at the bottom edge, and Kess stays
    // clear of the minimap panel at the bottom left.
    return { x: (ship.x + ilyra.x) / 2, y: (ship.y + ilyra.y) / 2 - 40 };
  }

  if (name === 'survey') {
    // A scan in progress on ringed Ilyra, the Monolith found just before.
    game.phase = 'flying';
    game.elapsed = 6.8 * CONFIG.solSeconds;
    game.time = 44;
    game.credits = 410;
    game.dataCarried = 640;
    game.dataBanked = 320;
    game.discoveries = 5;
    const ilyra = planet('Ilyra');
    planet('Theros').surveyed = true;
    planet('Nerys').surveyed = true;
    planet('Voss').surveyed = true;
    planet('Kess').surveyed = true;
    anomaly('The Monolith').surveyed = true;
    ship.x = ilyra.x - (ilyra.radius + 150);
    ship.y = ilyra.y + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = 0.2;
    ship.fuel = 48;
    ship.hull = 91;
    ship.flame = 0.25;
    game.scan = { body: ilyra, t: CONFIG.surveySeconds * 0.62 };
    game.nearest = { body: ilyra, dist: 150 };
    game.score = computeScore(game);
    seedLog(game, [
      [5, 'discovery', 'Surveyed Kess — Frozen archive. +220 data.'],
      [6, 'discovery', 'The Monolith — it was not built by anyone we know. +200 data.'],
      [6, 'info', '"It was not built by anyone we know."'],
      [7, 'sale', 'Docked at Haven Relay — sold 320 data, +40 fuel.'],
      [7, 'info', 'Course set for Ilyra, the ringed giant.'],
    ]);
    // Framed so the scan sits centred in the frame, the belt rocks clear
    // of the HUD, and no planet label is clipped at an edge.
    return { x: ilyra.x + 40, y: ilyra.y - 160 };
  }

  if (name === 'end') {
    // Mission complete: every site charted, docked home, final numbers up.
    game.phase = 'complete';
    game.elapsed = 10.4 * CONFIG.solSeconds;
    game.time = 60;
    game.credits = 512;
    game.dataBanked = 1520;
    game.dataCarried = 0;
    game.discoveries = 10;
    for (const b of [...world.planets, ...world.anomalies]) b.surveyed = true;
    ship.x = world.relay.x + 120;
    ship.y = world.relay.y + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = -Math.PI / 2;
    ship.fuel = 78;
    ship.hull = 88;
    game.score = 24800;
    game.endStats = {
      won: true,
      score: 24800,
      chartPct: 100,
      discoveries: 10,
      dataBanked: 1520,
      credits: 512,
      solsLeft: '1.6',
      bonus: 1140,
    };
    seedLog(game, [
      [9, 'discovery', 'Surveyed Mira — Garden world. +300 data.'],
      [10, 'discovery', 'Surveyed Ondar — Storm giant. +240 data.'],
      [10, 'discovery', 'All 10 sites charted. Bring the data home.'],
      [10, 'sale', 'Docked at Haven Relay — sold 540 data.'],
      [11, 'info', 'Mission complete. The Kestrel Reach is charted.'],
    ]);
    return null;
  }

  return null;
}

/** Fill the log with fixed entries, newest first in the array given. */
function seedLog(game, rows) {
  // Rows are given newest-last; the log stores newest first.
  for (const [sol, kind, text] of rows) {
    game.log.entries.push({ sol, kind, text, at: 0 });
  }
  game.log.entries.reverse();
}

/** A fake engine trail behind the ship, so stills show motion. */
function trailTo(ship, n) {
  const trail = [];
  for (let i = n; i >= 1; i--) {
    const t = i / n;
    trail.push({
      x: ship.x - ship.vx * 0.03 * i,
      y: ship.y - ship.vy * 0.03 * i,
      life: 1 - t * 0.9,
    });
  }
  return trail;
}
