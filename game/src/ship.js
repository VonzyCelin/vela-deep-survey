// ship.js — the survey ship Vela: thrust physics, fuel, autopilot and damage.
// The ship drifts: thrust adds velocity, space drag bleeds it slowly away,
// and a boost burns fuel four times as fast for twice the push.

import { CONFIG } from './config.js';
import { clamp } from './world.js';

/** A fresh ship, parked beside Haven Relay at the start of the mission. */
export function createShip(world) {
  return {
    x: world.relay.x + 120,
    y: world.relay.y + 60,
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2, // nose points up the screen
    fuel: CONFIG.fuelCapacity,
    hull: CONFIG.hullMax,
    thrusting: false,
    boosting: false,
    flame: 0, // 0..1, how hard the engine is burning this frame
    target: null, // autopilot destination {x, y, label} or null
    trail: [], // recent positions, drawn as an engine trail
  };
}

/**
 * Step the ship one frame. `keys` is the live input state, `dt` seconds.
 * Returns how much fuel was burned, so the game can log a dry tank.
 */
export function stepShip(ship, keys, dt) {
  let ax = 0;
  let ay = 0;
  const boosting = (keys.shift || keys.Shift) && ship.fuel > 0;
  const accel = boosting ? CONFIG.boostAccel : CONFIG.thrustAccel;
  if (keys.up) ay -= accel;
  if (keys.down) ay += accel;
  if (keys.left) ax -= accel;
  if (keys.right) ax += accel;

  // Autopilot: a clicked destination steers the ship on its own.
  if (ship.target && ax === 0 && ay === 0) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) {
      ship.target = null;
    } else {
      const pull = Math.min(accel * 0.7, (d / 120) * accel);
      ax = (dx / d) * pull;
      ay = (dy / d) * pull;
    }
  }

  const thrusting = ax !== 0 || ay !== 0;
  ship.thrusting = thrusting;
  ship.boosting = boosting && thrusting;
  ship.flame = thrusting ? (boosting ? 1 : 0.65) : Math.max(0, ship.flame - dt * 6);

  if (thrusting) {
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    // Face the direction of travel.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 30) ship.heading = Math.atan2(ship.vy, ship.vx) + Math.PI / 2;
  }

  // Drag, then the speed cap.
  const dragFactor = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const maxSpeed = boosting ? CONFIG.boostMaxSpeed : CONFIG.maxSpeed;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: bounce softly off the map border.
  const m = 60;
  const size = CONFIG.worldSize;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > size - m) { ship.x = size - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > size - m) { ship.y = size - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Fuel burn.
  let burned = 0;
  if (thrusting && ship.fuel > 0) {
    burned = (boosting ? CONFIG.fuelBurnBoost : CONFIG.fuelBurnThrust) * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
  }

  // Engine trail: keep the last second of positions.
  ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
  for (const p of ship.trail) p.life -= dt * 1.4;
  while (ship.trail.length > 0 && ship.trail[0].life <= 0) ship.trail.shift();
  if (ship.trail.length > 60) ship.trail.shift();

  return burned;
}

/** Ship speed in px/s. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Damage the hull, clamped at zero. Returns true when the hull just failed. */
export function damageHull(ship, amount) {
  const before = ship.hull;
  ship.hull = clamp(ship.hull - amount, 0, CONFIG.hullMax);
  return before > 0 && ship.hull <= 0;
}
