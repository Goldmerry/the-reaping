/** Serializable sfc32 pseudo-random generator. All engine randomness flows through here. */
export interface RngState { a: number; b: number; c: number; d: number }

export interface Rng {
  state: RngState;
  next(): number;
  int(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: T[]): T[];
  weighted<T>(items: readonly T[], weight: (t: T) => number): T;
}

export function rngFromState(initial: RngState): Rng {
  const state: RngState = { a: initial.a >>> 0, b: initial.b >>> 0, c: initial.c >>> 0, d: initial.d >>> 0 };

  const next = (): number => {
    const t = (((state.a + state.b) >>> 0) + state.d) >>> 0;
    state.d = (state.d + 1) >>> 0;
    state.a = (state.b ^ (state.b >>> 9)) >>> 0;
    state.b = (state.c + (state.c << 3)) >>> 0;
    state.c = ((state.c << 21) | (state.c >>> 11)) >>> 0;
    state.c = (state.c + t) >>> 0;
    return t / 4294967296;
  };

  const rng: Rng = {
    state,
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    chance(p) {
      return next() < p;
    },
    pick(items) {
      if (items.length === 0) throw new Error('pick from empty list');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = items[i] as (typeof items)[number];
        items[i] = items[j] as (typeof items)[number];
        items[j] = tmp;
      }
      return items;
    },
    weighted(items, weight) {
      const ws = items.map(t => Math.max(0, weight(t)));
      const total = ws.reduce((s, w) => s + w, 0);
      if (!(total > 0)) throw new Error('weighted pick with no positive weights');
      let r = next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= ws[i] as number;
        if (r < 0 && (ws[i] as number) > 0) return items[i] as (typeof items)[number];
      }
      // Floating-point edge: return the last positive-weight item.
      for (let i = items.length - 1; i >= 0; i--) if ((ws[i] as number) > 0) return items[i] as (typeof items)[number];
      throw new Error('unreachable');
    },
  };
  return rng;
}

export function createRng(seed: number): Rng {
  const s = seed >>> 0;
  const rng = rngFromState({ a: s, b: (s ^ 0x9e3779b9) >>> 0, c: (s ^ 0x85ebca6b) >>> 0, d: 1 });
  for (let i = 0; i < 15; i++) rng.next();
  return rng;
}

/** App-only: a fresh random seed. Never used inside the engine. */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] as number;
}
