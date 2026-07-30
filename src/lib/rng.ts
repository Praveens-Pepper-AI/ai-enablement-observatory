/**
 * Deterministic pseudo-random number generation.
 *
 * The whole synthetic dataset is a pure function of one seed, so every build,
 * every developer machine, and every screenshot shows identical numbers. That
 * matters more than it sounds: an executive dashboard whose figures shift
 * between reloads cannot be reviewed.
 */

/** mulberry32 — small, fast, good enough distribution for fixtures. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const rng: Rng = {
    next,
    int: (minInclusive, maxInclusive) =>
      minInclusive + Math.floor(next() * (maxInclusive - minInclusive + 1)),
    float: (min, max) => min + next() * (max - min),
    bool: (probabilityTrue = 0.5) => next() < probabilityTrue,
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error("rng.pick called with an empty array");
      return items[Math.floor(next() * items.length)] as T;
    },
    weighted: <T>(entries: ReadonlyArray<readonly [T, number]>): T => {
      const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
      if (total <= 0) throw new Error("rng.weighted called with non-positive total weight");
      let roll = next() * total;
      for (const [value, weight] of entries) {
        roll -= weight;
        if (roll <= 0) return value;
      }
      return entries[entries.length - 1]![0];
    },
    sample: <T>(items: readonly T[], count: number): T[] => {
      const pool = [...items];
      const take = Math.max(0, Math.min(count, pool.length));
      const out: T[] = [];
      for (let i = 0; i < take; i += 1) {
        const index = Math.floor(next() * pool.length);
        out.push(pool[index] as T);
        pool.splice(index, 1);
      }
      return out;
    },
    /** Box–Muller, clamped, for realistic bell-shaped spreads. */
    normal: (mean, stdDev, min = -Infinity, max = Infinity) => {
      const u1 = Math.max(next(), Number.EPSILON);
      const u2 = next();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      return Math.min(max, Math.max(min, mean + z * stdDev));
    },
  };

  return rng;
}

export interface Rng {
  next(): number;
  int(minInclusive: number, maxInclusive: number): number;
  float(min: number, max: number): number;
  bool(probabilityTrue?: number): boolean;
  pick<T>(items: readonly T[]): T;
  weighted<T>(entries: ReadonlyArray<readonly [T, number]>): T;
  sample<T>(items: readonly T[], count: number): T[];
  normal(mean: number, stdDev: number, min?: number, max?: number): number;
}

/** Stable 32-bit hash, so a name can seed its own sub-generator. */
export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic hex string of `length` characters, for commit SHAs. */
export function hexToken(rng: Rng, length: number): string {
  const alphabet = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < length; i += 1) out += alphabet[rng.int(0, 15)];
  return out;
}
