// world.js — builds the Kestrel Reach: the star, its seven planets, the three
// anomalies, the asteroid belt, the Haven Relay station and the raiders.
// Everything is placed from the fixed seed in config.js, so every pilot
// charts the same system and every screenshot is reproducible.

import { CONFIG } from './config.js';
import { makeRng, range, rangeInt } from './random.js';

/** Build a fresh world. Returns the whole static system. */
export function buildWorld() {
  const rng = makeRng(CONFIG.seed);
  const half = CONFIG.worldSize / 2;
  const cx = half;
  const cy = half;

  // Planets: each on its own orbit, at a fixed angle, with a few seeded
  // surface marks (craters, seas) so every world has its own face.
  const planets = CONFIG.planets.map((p, i) => {
    const angle = range(rng, 0, Math.PI * 2);
    const x = cx + Math.cos(angle) * p.orbit;
    const y = cy + Math.sin(angle) * p.orbit;
    const marks = [];
    const markCount = rangeInt(rng, 5, 9);
    for (let m = 0; m < markCount; m++) {
      marks.push({
        a: range(rng, 0, Math.PI * 2),
        d: range(rng, 0.15, 0.8) * p.radius,
        r: range(rng, 3, 10),
        shade: rng() < 0.5 ? 'dark' : 'light',
      });
    }
    return {
      id: `planet-${i}`,
      ...p,
      x,
      y,
      angle,
      marks,
      surveyed: false,
      ring: p.name === 'Ilyra' || p.name === 'Ondar',
      ringTilt: range(rng, -0.5, 0.5),
    };
  });

  // Anomalies: tucked into the gaps between orbits, far from the lanes.
  const anomalies = CONFIG.anomalies.map((a, i) => {
    const angle = range(rng, 0, Math.PI * 2);
    const orbit = [980, 1750, 3050][i];
    return {
      id: `anomaly-${i}`,
      ...a,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      surveyed: false,
      pulse: range(rng, 0, Math.PI * 2),
    };
  });

  // The asteroid belt: a ring of tumbling rocks between Voss and Ilyra.
  const asteroids = [];
  for (let i = 0; i < CONFIG.beltCount; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const orbit = range(rng, CONFIG.beltInner, CONFIG.beltOuter);
    const r = range(rng, 7, 22);
    const verts = [];
    const n = rangeInt(rng, 6, 9);
    for (let v = 0; v < n; v++) {
      verts.push(range(rng, 0.7, 1.25));
    }
    asteroids.push({
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      r,
      verts,
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.4, 0.4),
      gray: rangeInt(rng, 110, 175),
    });
  }

  // Haven Relay: the home station, parked just off Theros' orbit.
  const relayAngle = planets[0].angle + 0.9;
  const relay = {
    x: cx + Math.cos(relayAngle) * 900,
    y: cy + Math.sin(relayAngle) * 900,
    radius: 46,
  };

  // Raiders: pirate skiffs that prowl the belt, waiting for a laden survey ship.
  const raiders = [];
  for (let i = 0; i < CONFIG.raiderCount; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const orbit = range(rng, CONFIG.beltInner, CONFIG.beltOuter);
    raiders.push({
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      vx: 0,
      vy: 0,
      heading: 0,
      state: 'prowl', // prowl | chase | flee
      chaseTimer: 0,
      ramCooldown: 0,
    });
  }

  // Background: three parallax star layers and a few soft nebulae.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 150, 70][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: range(rng, 0, CONFIG.worldSize),
        y: range(rng, 0, CONFIG.worldSize),
        layer,
        size: range(rng, 0.6, layer === 2 ? 2.2 : 1.4),
        twinkle: range(rng, 0, Math.PI * 2),
        warm: rng() < 0.25,
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#2a1a5e', '#0e3a4a', '#4a1e3a', '#1e3a1e'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: range(rng, 0, CONFIG.worldSize),
      y: range(rng, 0, CONFIG.worldSize),
      r: range(rng, 500, 1100),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  return { cx, cy, planets, anomalies, asteroids, relay, raiders, stars, nebulae };
}

/** Every chartable body in the world, planets first, then anomalies. */
export function chartables(world) {
  return [...world.planets, ...world.anomalies];
}

/** Fraction of the system charted, 0..1. */
export function chartFraction(world) {
  const all = chartables(world);
  const done = all.filter((b) => b.surveyed).length;
  return all.length === 0 ? 0 : done / all.length;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Clamp a value into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
