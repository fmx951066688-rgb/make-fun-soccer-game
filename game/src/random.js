// A small seeded generator (mulberry32) so a screenshot scene staged from a
// seed always plays out the same way, and the live game can be re-seeded too.
export function makeRng(seed) {
  let a = 0;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    a = (a * 31 + text.charCodeAt(i)) >>> 0;
  }
  let state = (a ^ 0x9e3779b9) >>> 0;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from the seeded generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry of an array with the seeded generator. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
