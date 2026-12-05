// random.js — a tiny seeded RNG so the Kestrel Reach is the same every run,
// and so the screenshot scenes are reproducible frame for frame.

/** Mulberry32: a small, fast, seedable PRNG. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a number in [min, max) from a rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick an integer in [min, max] from a rng. */
export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

/** Pick one element of an array from a rng. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
