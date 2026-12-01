// STARSHARD — game/src/random.js
// One job: a small seeded random generator so every staged screenshot
// (and every replayed run) is exactly reproducible from its seed.
// mulberry32: tiny, fast, good enough for gameplay randomness.

/** Build a generator from any integer seed. */
export function createRng(seed) {
  let a = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** One element of an array, uniformly. */
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    /** True with probability p (0..1). */
    chance(p) {
      return this.next() < p;
    },
    /** Random angle in radians, 0..2PI. */
    angle() {
      return this.next() * Math.PI * 2;
    },
    /** Shuffle a list in place (Fisher-Yates) and return it. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
}

/** Turn an arbitrary seed string into a stable integer seed. */
export function seedFromString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
