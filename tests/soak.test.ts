import { test, expect, describe } from 'vitest';
import { advance, newGame } from '../src/engine/game';
import { ALL_TEMPLATES } from '../src/engine/events';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import { getStats } from '../src/engine/stats';
import type { GameState } from '../src/engine/types';

// ~3,000 Games in total across even and odd cast shapes (spec §10: "thousands of simulated Games").
const CASTS: { label: string; districts: number; per: number; games: number }[] = [
  { label: '2 tributes (1×2)', districts: 1, per: 2, games: 500 },
  { label: '3 tributes (3×1)', districts: 3, per: 1, games: 500 },
  { label: '3 tributes (1×3)', districts: 1, per: 3, games: 300 },
  { label: '8 tributes (4×2)', districts: 4, per: 2, games: 400 },
  { label: '21 tributes (7×3)', districts: 7, per: 3, games: 300 },
  { label: '24 tributes (12×2)', districts: 12, per: 2, games: 600 },
  { label: '24 tributes (24×1)', districts: 24, per: 1, games: 200 },
  { label: '48 tributes (12×4)', districts: 12, per: 4, games: 150 },
];

const fired = new Map<string, number>();
const finalDays24: number[] = [];
const openingDeathShare24: number[] = [];

function playChecked(districts: number, per: number, seed: number): GameState {
  const setup = randomizeSetup(resizeSetup(defaultSetup(), districts, per), createRng(seed + 7919));
  const s = newGame(setup, seed);
  let phases = 0;
  while (!s.over) {
    const aliveBefore = new Set(s.tributes.filter(t => t.alive).map(t => t.id));
    const alliancesBefore = new Map<string, string[]>();
    for (const t of s.tributes) {
      if (t.alive && t.allianceId) alliancesBefore.set(t.allianceId, [...(alliancesBefore.get(t.allianceId) ?? []), t.id]);
    }
    const rec = advance(s);
    phases++;
    const seen = rec.sections.flatMap(s => s.actions).flatMap(e => e.participants);
    // Participants are living at phase start and appear once.
    expect(new Set(seen).size).toBe(seen.length);
    for (const id of seen) expect(aliveBefore.has(id)).toBe(true);
    // Everyone living at phase start appears, unless the Games ended mid-phase.
    if (!s.over) expect(seen.length).toBe(aliveBefore.size);
    // Allies at phase start appear in the same event (unless the phase stopped before them).
    for (const members of alliancesBefore.values()) {
      const idx = new Set(members.filter(m => seen.includes(m)).map(m => rec.sections.flatMap(s => s.actions).findIndex(e => e.participants.includes(m))));
      expect(idx.size).toBeLessThanOrEqual(1);
      if (!s.over) expect(members.every(m => seen.includes(m))).toBe(true);
    }
    for (const e of rec.sections.flatMap(s => s.actions)) fired.set(e.templateId, (fired.get(e.templateId) ?? 0) + 1);
    expect(s.day).toBeLessThanOrEqual(40);
  }
  // Nobody appears after their death.
  s.log.forEach((rec, i) => {
    for (const id of rec.sections.flatMap(s => s.actions).flatMap(e => e.participants)) {
      const d = s.tributes.find(t => t.id === id)!.death;
      if (d) expect(d.phaseIndex).toBeGreaterThanOrEqual(i);
    }
  });
  const living = s.tributes.filter(t => t.alive);
  expect(living).toHaveLength(1);
  expect(s.victorId).toBe(living[0]!.id);
  expect(getStats(s).placements).toHaveLength(s.totalTributes);
  expect(phases).toBe(s.log.length);
  return s;
}

describe('soak', () => {
  for (const cast of CASTS) {
    test(cast.label, () => {
      for (let seed = 1; seed <= cast.games; seed++) {
        const s = playChecked(cast.districts, cast.per, seed);
        if (cast.districts * cast.per === 24) {
          finalDays24.push(s.log[s.log.length - 1]!.day);
          openingDeathShare24.push(s.log[0]!.deaths.length / 24);
        }
      }
    }, 180_000);
  }

  test('pacing for 24 tributes', () => {
    const sorted = [...finalDays24].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    const openingAvg = openingDeathShare24.reduce((a, b) => a + b, 0) / openingDeathShare24.length;
    console.log(`24-tribute median final day ${median}, range ${sorted[0]}–${sorted[sorted.length - 1]}, avg opening deaths ${(openingAvg * 100).toFixed(1)}%`);
    expect(median).toBeGreaterThanOrEqual(4);
    expect(median).toBeLessThanOrEqual(12);
    expect(openingAvg).toBeGreaterThanOrEqual(0.15);
    expect(openingAvg).toBeLessThanOrEqual(0.45);
  });

  test('every template fires at least once', () => {
    const never = ALL_TEMPLATES.map(t => t.id).filter(id => !fired.has(id));
    expect(never).toEqual([]);
  });
});
