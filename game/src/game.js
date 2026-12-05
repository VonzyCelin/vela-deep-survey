// game.js — the mission itself: phases, the clock, scanning, docking,
// hazards, scoring and the win/lose conditions. This is the rulebook;
// render.js draws it, main.js drives it.

import { CONFIG } from './config.js';
import { buildWorld, chartables, chartFraction, dist, clamp } from './world.js';
import { createShip, stepShip, shipSpeed, damageHull } from './ship.js';
import { createLog, addLog, formatSol } from './log.js';
import { playScan, playDiscovery, playDock, playAlarm, playFlare, toggleMute } from './audio.js';

/** Phases: title -> flying -> (paused) -> complete | failed */
export function createGame() {
  const world = buildWorld();
  return {
    world,
    ship: createShip(world),
    log: createLog(),
    phase: 'title', // title | flying | paused | complete | failed
    elapsed: 0, // mission seconds flown
    credits: 40, // starting purse: enough for a little fuel, not much else
    dataBanked: 0, // survey data sold at the relay
    dataCarried: 0, // survey data aboard, lost if the hull fails
    discoveries: 0,
    score: 0,
    scan: null, // {body, t} while a scan channel is running
    nearest: null, // nearest chartable body, for the scan prompt
    flare: { active: false, timer: CONFIG.flareInterval, warn: false },
    shake: 0, // screen shake, 0..1
    banner: null, // {title, sub, t, ttl} big centre announcement
    helpOpen: false,
    failReason: '',
    endStats: null,
    damageCooldown: 0,
    time: 0, // wall-clock seconds since boot, for animation
    autopilotLabel: '',
  };
}

/** Start the mission from the title screen. */
export function startMission(game) {
  game.phase = 'flying';
  game.elapsed = 0;
  addLog(game.log, 1, 'info', 'Mission clock started. Chart the Reach, then dock at Haven Relay.');
  addLog(game.log, 1, 'info', 'Fly with WASD or arrows. E scans a world in range. Click space to set a course.');
  showBanner(game, 'SURVEY THE KESTREL REACH', 'Chart 7 planets and 3 anomalies — then bring the data home.');
}

/** Show a big centre banner for a few seconds. */
export function showBanner(game, title, sub, ttl = 4) {
  game.banner = { title, sub, t: 0, ttl };
}

/** Mission sols left, as a float. */
export function solsLeft(game) {
  return CONFIG.missionSols - game.elapsed / CONFIG.solSeconds;
}

/** Current score, recomputed from the mission state. */
export function computeScore(game) {
  const chartPct = Math.round(chartFraction(game.world) * 100);
  return (
    (game.dataBanked + game.dataCarried) * CONFIG.scorePerData +
    game.credits * CONFIG.scorePerCredit +
    game.discoveries * CONFIG.scorePerDiscovery +
    chartPct * CONFIG.chartBonusPerPercent
  );
}

/** Step the whole mission one frame. `input` is the live input state. */
export function stepGame(game, input, audio, dt) {
  game.time += dt;
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.ttl) game.banner = null;
  }
  game.shake = Math.max(0, game.shake - dt * 2.2);
  game.damageCooldown = Math.max(0, game.damageCooldown - dt);

  if (game.phase === 'title') {
    // The title screen drifts the camera slowly over the system.
    if (input.anyKey || input.click) {
      startMission(game);
      return;
    }
    return;
  }
  if (game.phase === 'paused') {
    if (input.pressed.has('KeyP') || input.pressed.has('Escape')) game.phase = 'flying';
    return;
  }
  if (game.phase === 'complete' || game.phase === 'failed') {
    if (input.pressed.has('KeyR')) restartGame(game);
    return;
  }

  // --- flying ---
  game.elapsed += dt;

  // Pause / help / mute.
  if (input.pressed.has('KeyP') || input.pressed.has('Escape')) {
    game.phase = 'paused';
    return;
  }
  if (input.pressed.has('KeyH')) game.helpOpen = !game.helpOpen;
  if (input.pressed.has('KeyM')) {
    toggleMute(audio);
  }

  // Click: set an autopilot course to that point in the world.
  if (input.click && game.view) {
    const wx = game.view.camX + input.click.x / game.view.zoom;
    const wy = game.view.camY + input.click.y / game.view.zoom;
    game.ship.target = { x: wx, y: wy };
    game.autopilotLabel = 'Course set';
  }

  // Fly the ship.
  const keys = input.keys;
  stepShip(game.ship, keys, dt);
  if (game.ship.fuel <= 0 && game.ship.thrusting) {
    addLogOnce(game, 'fuel-dry', 'Fuel dry. Drift to the relay, or call the rescue tug with R — it costs credits and time.');
  }

  // Rescue tug: R when stranded with no fuel.
  if (input.pressed.has('KeyR') && game.ship.fuel <= 0) {
    rescueShip(game);
  }

  // Nearest chartable body, for the scan prompt and the E key.
  const ship = game.ship;
  let nearest = null;
  let nearestD = Infinity;
  for (const body of chartables(game.world)) {
    const d = dist(ship.x, ship.y, body.x, body.y) - body.radius;
    if (d < nearestD) {
      nearestD = d;
      nearest = body;
    }
  }
  game.nearest = nearestD < 260 ? { body: nearest, dist: nearestD } : null;

  // Scanning: E near an unsurveyed body starts a channel.
  if (input.pressed.has('KeyE') && game.nearest && !game.nearest.body.surveyed && !game.scan) {
    game.scan = { body: game.nearest.body, t: 0 };
    playScan(audio);
  }
  if (game.scan) {
    const body = game.scan.body;
    const d = dist(ship.x, ship.y, body.x, body.y) - body.radius;
    game.scan.t += dt;
    if (d > 320 || shipSpeed(ship) > 240) {
      game.scan = null; // broke the channel: too far or too fast
      addLog(game.log, currentSol(game), 'warning', `Scan of ${body.name} interrupted — hold still and stay close.`);
    } else if (game.scan.t >= CONFIG.surveySeconds) {
      completeSurvey(game, body, audio);
      game.scan = null;
    }
  }

  // Docking at the relay: slow and close sells data, refuels, repairs.
  const relay = game.world.relay;
  const relayD = dist(ship.x, ship.y, relay.x, relay.y);
  if (relayD < relay.radius + 70 && shipSpeed(ship) < 120) {
    dockAtRelay(game, audio);
  }

  // Solar flares: a warning, then burning light near the star.
  updateFlares(game, audio, dt);

  // Asteroid collisions.
  updateAsteroids(game, audio, dt);

  // Raiders hunt a ship carrying data.
  updateRaiders(game, audio, dt);

  // Star scoop: skimming the star refills fuel — at a price in hull.
  const starD = dist(ship.x, ship.y, game.world.cx, game.world.cy);
  if (starD < CONFIG.starRadius + 160 && starD > CONFIG.starRadius + 40) {
    if (ship.fuel < CONFIG.fuelCapacity) {
      ship.fuel = Math.min(CONFIG.fuelCapacity, ship.fuel + 14 * dt);
      if (Math.random() < dt * 0.5) {
        addLog(game.log, currentSol(game), 'warning', 'Scooping plasma from Kestrel — hot, but free.');
      }
    }
  }

  // Mission clock: out of time ends the run.
  if (solsLeft(game) <= 0) {
    endMission(game, false, 'The mission window closed. The Reach keeps its secrets — for now.');
    return;
  }

  // Hull failure ends the run, and the data aboard is lost with the ship.
  if (ship.hull <= 0) {
    endMission(game, false, 'Hull breach. Vela is adrift, and the data aboard is lost with her.');
    return;
  }

  game.score = computeScore(game);
}

// --- helpers ---

const onceFlags = new Set();
function addLogOnce(game, key, text) {
  if (onceFlags.has(key)) return;
  onceFlags.add(key);
  addLog(game.log, currentSol(game), 'warning', text);
}

export function currentSol(game) {
  return Math.floor(game.elapsed / CONFIG.solSeconds) + 1;
}

/** Finish a survey: the body is charted, data is banked aboard, log it. */
function completeSurvey(game, body, audio) {
  body.surveyed = true;
  game.discoveries += 1;
  game.dataCarried += body.value;
  const sol = currentSol(game);
  addLog(game.log, sol, 'discovery', `Surveyed ${body.name} — ${body.kind}. +${body.value} data.`);
  addLog(game.log, sol, 'info', `"${body.blurb}"`);
  playDiscovery(audio);
  showBanner(game, `${body.name.toUpperCase()} CHARTED`, `${body.kind} · +${body.value} data aboard`, 3.5);
  if (chartFraction(game.world) >= 1) {
    showBanner(game, 'THE REACH IS CHARTED', 'Every world and wonder mapped. Dock at Haven Relay to finish.', 5);
    addLog(game.log, sol, 'discovery', 'All 10 sites charted. Bring the data home to Haven Relay.');
  }
}

/** Docking: sell data, buy fuel and repairs automatically up to what credits allow. */
function dockAtRelay(game, audio) {
  const ship = game.ship;
  let sold = 0;
  let fueled = 0;
  let repaired = 0;
  if (game.dataCarried > 0) {
    sold = game.dataCarried;
    game.credits += sold * CONFIG.dataPerCredit;
    game.dataBanked += sold;
    game.dataCarried = 0;
  }
  // Spend up to half the purse on fuel, then on repairs.
  const fuelNeed = CONFIG.fuelCapacity - ship.fuel;
  if (fuelNeed > 1 && game.credits > 0) {
    const afford = Math.min(fuelNeed, game.credits / CONFIG.refuelCostPerUnit);
    const spend = afford * CONFIG.refuelCostPerUnit;
    ship.fuel += afford;
    game.credits -= spend;
    fueled = Math.round(afford);
  }
  const hullNeed = CONFIG.hullMax - ship.hull;
  if (hullNeed > 1 && game.credits > 0) {
    const afford = Math.min(hullNeed, game.credits / CONFIG.repairCostPerUnit);
    const spend = afford * CONFIG.repairCostPerUnit;
    ship.hull += afford;
    game.credits -= spend;
    repaired = Math.round(afford);
  }
  const sol = currentSol(game);
  if (sold > 0 || fueled > 0 || repaired > 0) {
    const parts = [];
    if (sold > 0) parts.push(`sold ${sold} data`);
    if (fueled > 0) parts.push(`+${fueled} fuel`);
    if (repaired > 0) parts.push(`+${repaired} hull`);
    addLog(game.log, sol, 'sale', `Docked at Haven Relay — ${parts.join(', ')}.`);
    playDock(audio);
  }
  // Docking with a fully charted Reach completes the mission.
  if (chartFraction(game.world) >= 1 && game.dataCarried === 0) {
    endMission(game, true, '');
  }
}

/** Solar flares: warn, then burn anything close to the star. */
function updateFlares(game, audio, dt) {
  const flare = game.flare;
  const starD = dist(game.ship.x, game.ship.y, game.world.cx, game.world.cy);
  if (!flare.active) {
    flare.timer -= dt;
    if (flare.timer <= 3 && !flare.warn) {
      flare.warn = true;
      addLog(game.log, currentSol(game), 'warning', 'Solar flare building on Kestrel — keep clear of the inner system.');
      playFlare(audio);
    }
    if (flare.timer <= 0) {
      flare.active = true;
      flare.t = 0;
      flare.timer = CONFIG.flareInterval;
      flare.warn = false;
    }
  } else {
    flare.t += dt;
    if (starD < CONFIG.starDangerRadius) {
      const died = damageHull(game.ship, CONFIG.flareDamagePerSec * dt);
      game.shake = Math.max(game.shake, 0.25);
      if (died) return;
    }
    if (flare.t >= CONFIG.flareDuration) flare.active = false;
  }
}

/** Asteroid hits: a bump, a shake, hull damage, and a log line. */
function updateAsteroids(game, audio, dt) {
  if (game.damageCooldown > 0) return;
  const ship = game.ship;
  for (const a of game.world.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + CONFIG.shipRadius) {
      const died = damageHull(ship, CONFIG.asteroidDamage);
      game.damageCooldown = CONFIG.asteroidDamageCooldown;
      game.shake = 0.7;
      // Shove the ship off the rock.
      const push = 140;
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx += nx * push;
      ship.vy += ny * push;
      addLog(game.log, currentSol(game), 'danger', `Asteroid strike — hull ${Math.round(ship.hull)}.`);
      playAlarm(audio);
      if (died) return;
      break;
    }
  }
}

/** Raiders: prowl the belt, chase a laden ship, ram it, then give up. */
function updateRaiders(game, audio, dt) {
  const ship = game.ship;
  for (const r of game.world.raiders) {
    r.ramCooldown = Math.max(0, r.ramCooldown - dt);
    const d = dist(ship.x, ship.y, r.x, r.y);
    if (r.state === 'prowl') {
      // Drift in a slow circle around the belt.
      r.heading += dt * 0.3;
      r.vx = Math.cos(r.heading) * 40;
      r.vy = Math.sin(r.heading) * 40;
      if (d < CONFIG.raiderChaseRadius && game.dataCarried >= 100 && game.phase === 'flying') {
        r.state = 'chase';
        r.chaseTimer = 0;
        addLog(game.log, currentSol(game), 'danger', 'Raider skiff on an intercept course — they want the survey data.');
        playAlarm(audio);
      }
    } else if (r.state === 'chase') {
      r.chaseTimer += dt;
      const nx = (ship.x - r.x) / (d || 1);
      const ny = (ship.y - r.y) / (d || 1);
      r.vx = nx * CONFIG.raiderSpeed;
      r.vy = ny * CONFIG.raiderSpeed;
      r.heading = Math.atan2(ny, nx);
      if (d < CONFIG.shipRadius + 18 && r.ramCooldown <= 0) {
        const died = damageHull(ship, CONFIG.raiderRamDamage);
        r.ramCooldown = 1.2;
        game.shake = 0.8;
        addLog(game.log, currentSol(game), 'danger', `Raider ram — hull ${Math.round(ship.hull)}.`);
        playAlarm(audio);
        if (died) return;
      }
      if (r.chaseTimer > CONFIG.raiderGiveUpSeconds || d > CONFIG.raiderChaseRadius * 1.6) {
        r.state = 'flee';
        r.chaseTimer = 0;
      }
    } else {
      // Flee: run away from the ship, then settle back to prowling.
      const nx = (r.x - ship.x) / (d || 1);
      const ny = (r.y - ship.y) / (d || 1);
      r.vx = nx * 220;
      r.vy = ny * 220;
      r.chaseTimer += dt;
      if (r.chaseTimer > 6) {
        r.state = 'prowl';
        r.chaseTimer = 0;
      }
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    // Raiders stay inside the Reach too.
    r.x = clamp(r.x, 80, CONFIG.worldSize - 80);
    r.y = clamp(r.y, 80, CONFIG.worldSize - 80);
  }
}

/** The rescue tug: costs credits and half a sol, drops you at the relay. */
function rescueShip(game) {
  const ship = game.ship;
  if (game.credits < CONFIG.rescueCost) {
    addLog(game.log, currentSol(game), 'danger', 'Rescue tug wants 150 credits. You cannot pay. Drift on, pilot.');
    return;
  }
  game.credits -= CONFIG.rescueCost;
  game.elapsed += CONFIG.rescueTimeCostSols * CONFIG.solSeconds;
  ship.x = game.world.relay.x + 120;
  ship.y = game.world.relay.y + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.fuel = 30;
  ship.target = null;
  addLog(game.log, currentSol(game), 'warning', 'Rescue tug towed Vela to Haven Relay. −150 credits, −half a sol.');
}

/** End the mission, win or lose, and freeze the final numbers. */
function endMission(game, won, reason) {
  game.phase = won ? 'complete' : 'failed';
  game.failReason = reason;
  const chartPct = Math.round(chartFraction(game.world) * 100);
  let bonus = 0;
  if (won) {
    bonus = CONFIG.dockBonus + Math.floor(solsLeft(game)) * CONFIG.timeBonusPerSolLeft;
  }
  game.score = computeScore(game) + bonus;
  game.endStats = {
    won,
    score: game.score,
    chartPct,
    discoveries: game.discoveries,
    dataBanked: game.dataBanked,
    credits: Math.round(game.credits),
    solsLeft: Math.max(0, solsLeft(game)).toFixed(1),
    bonus,
  };
  if (won) {
    showBanner(game, 'MISSION COMPLETE', 'The Kestrel Reach is charted. Vela comes home.', 6);
  }
}

/** Restart after a win or a loss: a fresh Reach, same seed. */
export function restartGame(game) {
  const fresh = createGame();
  Object.assign(game, fresh);
  startMission(game);
}

/** One-line mission status for the HUD. */
export function missionStatus(game) {
  if (game.phase === 'complete') return 'MISSION COMPLETE';
  if (game.phase === 'failed') return 'MISSION FAILED';
  const chartPct = Math.round(chartFraction(game.world) * 100);
  return `${chartPct}% CHARTED · ${formatSol(game.elapsed, CONFIG.solSeconds)}`;
}
