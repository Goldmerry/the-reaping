import { test, expect, describe } from 'vitest';
import {
  MAX_SPONSORS, pickLabel, revealLines, sponsorsByTribute, validateRoster, type Sponsor,
} from '../src/session/sponsors';
import { coercePrefs } from '../src/ui/autoplay';
import { advance, newGame } from '../src/engine/game';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import { getStats } from '../src/engine/stats';
import { castFromState } from '../src/io/recording';

describe('validateRoster', () => {
  test('named rows with picks become sponsors; several may share a pick', () => {
    const r = validateRoster([{ name: 'Sam', tributeId: 't1' }, { name: 'Priya', tributeId: 't1' }]);
    expect(r.problems).toEqual([]);
    expect(r.sponsors).toEqual([{ name: 'Sam', tributeId: 't1' }, { name: 'Priya', tributeId: 't1' }]);
  });
  test('names are trimmed', () => {
    expect(validateRoster([{ name: '  Sam ', tributeId: 't1' }]).sponsors).toEqual([{ name: 'Sam', tributeId: 't1' }]);
  });
  test('duplicate names ignoring case are a problem on both rows', () => {
    const r = validateRoster([{ name: 'Sam', tributeId: 't1' }, { name: ' sam ', tributeId: 't2' }]);
    expect(r.problems.length).toBeGreaterThan(0);
    expect(r.rowProblems[0]).toMatch(/already/i);
    expect(r.rowProblems[1]).toMatch(/already/i);
  });
  test('a pick needs a name', () => {
    const r = validateRoster([{ name: '  ', tributeId: 't1' }]);
    expect(r.rowProblems[0]).toMatch(/name/i);
    expect(r.problems.length).toBe(1);
  });
  test('names are at most 24 characters', () => {
    const r = validateRoster([{ name: 'x'.repeat(25), tributeId: 't1' }]);
    expect(r.rowProblems[0]).toMatch(/24/);
    expect(validateRoster([{ name: 'x'.repeat(24), tributeId: 't1' }]).problems).toEqual([]);
  });
  test('a named row without a pick sits out', () => {
    const r = validateRoster([{ name: 'Sam', tributeId: null }]);
    expect(r).toEqual({ sponsors: [], problems: [], rowProblems: [null] });
  });
  test('an empty row is ignored', () => {
    expect(validateRoster([{ name: '', tributeId: null }]).problems).toEqual([]);
  });
  test('at most 12 rows', () => {
    const rows = Array.from({ length: MAX_SPONSORS + 1 }, (_, i) => ({ name: `S${i}`, tributeId: 't1' }));
    expect(validateRoster(rows).problems.join(' ')).toMatch(/12/);
  });
});

test('sponsorsByTribute groups names in roster order', () => {
  const m = sponsorsByTribute([{ name: 'Sam', tributeId: 't1' }, { name: 'Jo', tributeId: 't1' }, { name: 'Ana', tributeId: 't2' }]);
  expect(m.get('t1')).toEqual(['Sam', 'Jo']);
  expect(m.get('t2')).toEqual(['Ana']);
});

test('pickLabel', () => {
  expect(pickLabel(['Sam'])).toBe("Sam's pick");
  expect(pickLabel(['Sam', 'Jo'])).toBe("Sam and Jo's pick");
  expect(pickLabel(['Sam', 'Jo', 'Ana'])).toBe("Sam, Jo and Ana's pick");
});

describe('revealLines', () => {
  const finished = () => {
    const g = newGame(randomizeSetup(resizeSetup(defaultSetup(), 12, 2), createRng(3)), 3);
    while (!g.over) advance(g);
    return g;
  };
  const g = finished();
  const stats = getStats(g);
  const cast = new Map(castFromState(g).map(c => [c.id, c]));
  const place = (id: string) => stats.placements.find(p => p.id === id)!;
  const victor = stats.victorId;
  const opening = stats.placements.find(p => p.day === 1 && p.time === 'morning' && p.place > 1)!;
  const later = stats.placements.filter(p => p.place > 1 && !(p.day === 1 && p.time === 'morning'));
  const second = later[0]!;
  const third = later[1]!;

  test('winners first, shared picks grouped, the rest by place', () => {
    const sponsors: Sponsor[] = [
      { name: 'Sam', tributeId: third.id }, { name: 'Priya', tributeId: victor },
      { name: 'Jo', tributeId: second.id }, { name: 'Ana', tributeId: second.id },
    ];
    const lines = revealLines(sponsors, stats, cast);
    expect(lines.map(l => l.names)).toEqual([['Priya'], ['Jo', 'Ana'], ['Sam']]);
    expect(lines[0]).toMatchObject({ won: true, tributeId: victor, text: `Priya picked ${cast.get(victor)!.name}, the victor!` });
    expect(lines[1]!.text.startsWith(`Jo and Ana picked ${cast.get(second.id)!.name}: `)).toBe(true);
    expect(lines[1]!.won).toBe(false);
    expect(lines[2]!.text).toBe(`Sam picked ${cast.get(third.id)!.name}: ${ordinal(third.place)}, died Day ${third.day}`);
  });

  test('a shared win reads "and"', () => {
    const lines = revealLines([{ name: 'Sam', tributeId: victor }, { name: 'Jo', tributeId: victor }], stats, cast);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.text).toBe(`Sam and Jo picked ${cast.get(victor)!.name}, the victor!`);
  });

  test('an opening death dies at the Cornucopia', () => {
    const lines = revealLines([{ name: 'Sam', tributeId: opening.id }], stats, cast);
    expect(lines[0]!.text).toBe(`Sam picked ${cast.get(opening.id)!.name}: ${ordinal(place(opening.id).place)}, died at the Cornucopia`);
  });

  test('nobody picked the victor: no winning line', () => {
    expect(revealLines([{ name: 'Sam', tributeId: second.id }], stats, cast).some(l => l.won)).toBe(false);
  });
});

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

test('ordinals in reveal text', async () => {
  const { ordinal: o } = await import('../src/session/sponsors');
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 24].map(o)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '24th']);
});

describe('prefs', () => {
  test('sponsors are off by default with no names', () => {
    expect(coercePrefs(undefined)).toMatchObject({ sponsors: false, sponsorNames: [] });
  });
  test('remembered names are cleaned', () => {
    const p = coercePrefs({ sponsors: true, sponsorNames: [' Sam ', 7, '', 'sam', 'x'.repeat(30), ...Array.from({ length: 15 }, (_, i) => `N${i}`)] });
    expect(p.sponsors).toBe(true);
    expect(p.sponsorNames[0]).toBe('Sam');
    expect(p.sponsorNames).not.toContain('sam');
    expect(p.sponsorNames.every(n => n.length > 0 && n.length <= 24)).toBe(true);
    expect(p.sponsorNames.length).toBeLessThanOrEqual(12);
  });
});

test('duplicate names are flagged whatever the row order, including rows sitting out', () => {
  const a = validateRoster([{ name: 'sam', tributeId: null }, { name: 'Sam', tributeId: 't1' }]);
  const b = validateRoster([{ name: 'Sam', tributeId: 't1' }, { name: 'sam', tributeId: null }]);
  for (const r of [a, b]) {
    expect(r.problems.length).toBeGreaterThan(0);
    expect(r.rowProblems.filter(Boolean)).toHaveLength(2);
    expect(r.rowProblems.find(Boolean)).toMatch(/another row is already called/i);
  }
});

test('an over-long name blocks Begin even on a row sitting out, so only valid names are remembered', () => {
  const r = validateRoster([{ name: 'Sam', tributeId: 't1' }, { name: 'x'.repeat(25), tributeId: null }]);
  expect(r.rowProblems[1]).toMatch(/24/);
  expect(r.problems.length).toBe(1);
});
