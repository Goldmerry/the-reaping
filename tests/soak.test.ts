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
const BY_ID = new Map(ALL_TEMPLATES.map(t => [t.id, t]));
const advanceMs48: number[] = [];
const soloCounts = [0, 0, 0, 0];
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
    const t0 = performance.now();
    const rec = advance(s);
    if (s.totalTributes === 48) advanceMs48.push(performance.now() - t0);
    phases++;
    // Turn limits per phase mode, and encounter step structure.
    for (const sec of rec.sections) {
      const steps = sec.actions.map(a => a.step);
      if (sec.kind === 'unit') {
        expect(steps.every(x => x === 'solo')).toBe(true);
        const n = sec.actions.length;
        if (rec.mode === 'normal') { expect(n).toBeLessThanOrEqual(3); soloCounts[n]!++; }
        if (rec.mode === 'opening' || rec.mode === 'feast') expect(n).toBe(1);
        if (rec.mode === 'arena') {
          expect(n).toBeLessThanOrEqual(2);
          if (n === 2) expect(BY_ID.get(sec.actions[1]!.templateId)?.tags).toContain('followUp');
        }
        // A turn ends right after an alliance-changing action.
        sec.actions.slice(0, -1).forEach(a => {
          const t = BY_ID.get(a.templateId)!;
          const changes = t.effects.some(e => e.kind === 'ally' || e.kind === 'leave' || e.kind === 'disband') || !!t.tags?.includes('betrayal');
          expect(changes, a.templateId).toBe(false);
        });
      } else {
        expect(['clash', 'approach,clash', 'clash,aftermath', 'approach,clash,aftermath']).toContain(steps.join(','));
        if (rec.mode !== 'normal') expect(steps).toEqual(['clash']);
      }
    }
    // Within the phase, nobody acts after the action that killed them.
    const deadInPhase = new Set<string>();
    for (const a of rec.sections.flatMap(x => x.actions)) {
      const actingIds = a.step === 'aftermath' ? [] : a.participants;
      for (const id of actingIds) expect(deadInPhase.has(id), `${id} acted after dying`).toBe(false);
      a.deaths.forEach(d => deadInPhase.add(d));
    }
    const seen = rec.sections.flatMap(sec => [...sec.sideA, ...sec.sideB]);
    // Participants are living at phase start; each is in at most one unit and one encounter section.
    for (const id of seen) expect(aliveBefore.has(id)).toBe(true);
    const unitIds = rec.sections.filter(x => x.kind === 'unit').flatMap(x => x.sideA);
    const encIds = rec.sections.filter(x => x.kind === 'encounter').flatMap(x => [...x.sideA, ...x.sideB]);
    expect(new Set(unitIds).size).toBe(unitIds.length);
    expect(new Set(encIds).size).toBe(encIds.length);
    // Everyone living at phase start appears, unless the Games ended mid-phase.
    if (!s.over) expect(new Set(seen).size).toBe(aliveBefore.size);
    // Allies at phase start act together: any side holding one of them holds every one still alive then.
    const diedSoFar = new Set<string>();
    for (const sec of rec.sections) {
      for (const side of [sec.sideA, sec.sideB]) {
        for (const members of alliancesBefore.values()) {
          if (side.some(id => members.includes(id))) {
            for (const m of members) if (!diedSoFar.has(m)) expect(side).toContain(m);
          }
        }
      }
      sec.actions.forEach(a => a.deaths.forEach(d => diedSoFar.add(d)));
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
    const total = soloCounts[1]! + soloCounts[2]! + soloCounts[3]!;
    console.log(`normal unit sections: 1 action ${(100 * soloCounts[1]! / total).toFixed(0)}%, 2 ${(100 * soloCounts[2]! / total).toFixed(0)}%, 3 ${(100 * soloCounts[3]! / total).toFixed(0)}%`);
    expect(median).toBeGreaterThanOrEqual(6);
    expect(median).toBeLessThanOrEqual(9);
    expect(openingAvg).toBeGreaterThanOrEqual(0.20);
    expect(openingAvg).toBeLessThanOrEqual(0.35);
  });

  test('48-tribute phases resolve quickly', () => {
    const mean = advanceMs48.reduce((a, b) => a + b, 0) / advanceMs48.length;
    console.log(`48-tribute mean advance() ${mean.toFixed(2)} ms`);
    expect(mean).toBeLessThan(50);
  });

  test('every template fires at least once', () => {
    const never = ALL_TEMPLATES.map(t => t.id).filter(id => !fired.has(id));
    expect(never).toEqual([]);
  });
});
