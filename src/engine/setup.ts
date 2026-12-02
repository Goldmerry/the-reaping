import type { Rng } from './rng';
import type { Gender, Setup, TributeSetup } from './types';
import { NAMES } from './names';
import { defaultSettings } from './settings';

export const LIMITS = { minDistricts: 1, maxDistricts: 24, minPer: 1, maxPer: 4, minTotal: 2, maxName: 40 } as const;
const GENDERS: Gender[] = ['male', 'female', 'nonbinary'];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.floor(v)));

function defaultTribute(slot: number): TributeSetup {
  return { name: '', gender: slot % 2 === 0 ? 'male' : 'female', image: null };
}

export function defaultSetup(): Setup {
  return resizeSetup({ districtCount: 0, perDistrict: 0, tributes: [], settings: defaultSettings() }, 12, 2);
}

export function resizeSetup(s: Setup, districtCount: number, perDistrict: number): Setup {
  const d = clamp(districtCount, LIMITS.minDistricts, LIMITS.maxDistricts);
  const p = clamp(perDistrict, LIMITS.minPer, LIMITS.maxPer);
  const tributes: TributeSetup[][] = [];
  for (let i = 0; i < d; i++) {
    const row: TributeSetup[] = [];
    for (let j = 0; j < p; j++) {
      const existing = s.tributes[i]?.[j];
      row.push(existing ? { ...existing } : defaultTribute(j));
    }
    tributes.push(row);
  }
  return { districtCount: d, perDistrict: p, tributes, settings: structuredClone(s.settings ?? defaultSettings()) };
}

/** Picks a random name not in `taken` (falls back to numbered names if the list runs out). */
export function pickFreshName(rng: Rng, taken: Set<string>): string {
  const free = NAMES.filter(n => !taken.has(n));
  if (free.length > 0) return rng.pick(free);
  let i = 2;
  for (;;) {
    const n = `${rng.pick(NAMES)} ${i++}`;
    if (!taken.has(n)) return n;
  }
}

export function randomizeTribute(t: TributeSetup, rng: Rng, taken: Set<string>): TributeSetup {
  const name = pickFreshName(rng, taken);
  taken.add(name);
  return { ...t, name, gender: rng.pick(GENDERS) };
}

export function randomizeSetup(s: Setup, rng: Rng): Setup {
  const taken = new Set<string>();
  return { ...s, tributes: s.tributes.map(row => row.map(t => randomizeTribute(t, rng, taken))) };
}

export function validateSetup(s: Setup): string[] {
  const problems: string[] = [];
  if (s.districtCount < LIMITS.minDistricts || s.districtCount > LIMITS.maxDistricts) {
    problems.push(`The number of Districts must be between ${LIMITS.minDistricts} and ${LIMITS.maxDistricts}.`);
  }
  if (s.perDistrict < LIMITS.minPer || s.perDistrict > LIMITS.maxPer) {
    problems.push(`Each District must have between ${LIMITS.minPer} and ${LIMITS.maxPer} tributes.`);
  }
  if (s.tributes.length !== s.districtCount || s.tributes.some(r => r.length !== s.perDistrict)) {
    problems.push('The tribute list does not match the District counts.');
  }
  if (s.districtCount * s.perDistrict < LIMITS.minTotal) {
    problems.push(`The Games need at least ${LIMITS.minTotal} tributes.`);
  }
  if (s.tributes.flat().some(t => t.name.length > LIMITS.maxName)) {
    problems.push(`Names can be at most ${LIMITS.maxName} characters.`);
  }
  return problems;
}
