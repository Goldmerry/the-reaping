import { test, expect, describe } from 'vitest';
import { ALL_TEMPLATES } from '../src/engine/events';
import { ARENAS, availableIn } from '../src/engine/arenas';
import { advanceMs48, fired, grp, lint, nb, playChecked, soloCounts } from './soakHelpers';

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

const finalDays24: number[] = [];
const openingDeathShare24: number[] = [];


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

  test('prose lint finds no continuity slips', () => {
    expect(lint.slice(0, 10)).toEqual([]);
    const share = nb.allNamed / Math.max(1, nb.sections);
    console.log(`nonbinary solo multi-action sections naming them every time: ${(share * 100).toFixed(1)}%`);
    expect(share).toBeLessThan(0.10);
    const gShare = grp.sameName / Math.max(1, grp.sections);
    console.log(`alliance multi-action sections opening every action with the same name: ${(gShare * 100).toFixed(1)}%`);
    expect(gShare).toBeLessThan(0.005);
  });

  test('every template that can happen in The Wilds fires at least once', () => {
    // Other arenas' templates are covered by soak-arenas.test.ts.
    const wildsPool = new Set<string>([...ARENAS.wilds.hazards.map(h => h.id), 'convergence']);
    const inWilds = (t: (typeof ALL_TEMPLATES)[number]) => availableIn(t, 'wilds') &&
      (!t.modes.includes('arena') || t.modes.length > 1 || !!t.hazards?.some(h => wildsPool.has(h)));
    const never = ALL_TEMPLATES.filter(inWilds).map(t => t.id).filter(id => !fired.has(id));
    expect(never).toEqual([]);
  });
});
