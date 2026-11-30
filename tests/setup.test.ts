import { test, expect } from 'vitest';
import { defaultSetup, resizeSetup, randomizeSetup, validateSetup, LIMITS } from '../src/engine/setup';
import { NAMES } from '../src/engine/names';
import { newGame } from '../src/engine/game';
import { createRng } from '../src/engine/rng';

const flat = (s: ReturnType<typeof defaultSetup>) => s.tributes.flat();

test('defaultSetup is 12 × 2 with 24 tributes', () => {
  const s = defaultSetup();
  expect(s.districtCount).toBe(12);
  expect(s.perDistrict).toBe(2);
  expect(flat(s)).toHaveLength(24);
  expect(s.tributes[0]?.[0]?.gender).toBe('male');
  expect(s.tributes[0]?.[1]?.gender).toBe('female');
  expect(flat(s).every(t => t.name === '' && t.image === null)).toBe(true);
});

test('resizeSetup keeps existing names and clamps', () => {
  const s = defaultSetup();
  s.tributes[0]![0]!.name = 'Ava';
  const r = resizeSetup(s, 3, 3);
  expect(r.tributes).toHaveLength(3);
  expect(r.tributes[0]).toHaveLength(3);
  expect(r.tributes[0]?.[0]?.name).toBe('Ava');
  expect(resizeSetup(s, 0, 2).districtCount).toBe(LIMITS.minDistricts);
  expect(resizeSetup(s, 30, 2).districtCount).toBe(LIMITS.maxDistricts);
  expect(resizeSetup(s, 2, 9).perDistrict).toBe(LIMITS.maxPer);
});

test('NAMES has at least 200 unique names', () => {
  expect(NAMES.length).toBeGreaterThanOrEqual(200);
  expect(new Set(NAMES).size).toBe(NAMES.length);
});

test('randomizeSetup produces unique names and valid genders', () => {
  const s = randomizeSetup(defaultSetup(), createRng(1));
  const names = flat(s).map(t => t.name);
  expect(names.every(n => n.length > 0)).toBe(true);
  expect(new Set(names).size).toBe(names.length);
  expect(flat(s).every(t => ['male', 'female', 'nonbinary'].includes(t.gender))).toBe(true);
});

test('validateSetup rejects fewer than 2 tributes total', () => {
  expect(validateSetup(resizeSetup(defaultSetup(), 1, 1))).not.toEqual([]);
  expect(validateSetup(resizeSetup(defaultSetup(), 1, 2))).toEqual([]);
});

test('validateSetup rejects names over 40 characters', () => {
  const s = defaultSetup();
  s.tributes[0]![0]!.name = 'x'.repeat(41);
  expect(validateSetup(s)).not.toEqual([]);
  s.tributes[0]![0]!.name = 'x'.repeat(40);
  expect(validateSetup(s)).toEqual([]);
});

test('fills blank names and allows duplicates', () => {
  const s = resizeSetup(defaultSetup(), 2, 2);
  s.tributes[0]![0]!.name = 'Sam';
  s.tributes[0]![1]!.name = 'Sam';
  s.tributes[1]![0]!.name = 'Ava';
  s.tributes[1]![1]!.name = '   ';
  const g = newGame(s, 5);
  expect(g.tributes.map(t => t.id)).toEqual(['t0', 't1', 't2', 't3']);
  expect(g.tributes[0]?.name).toBe('Sam');
  expect(g.tributes[1]?.name).toBe('Sam');
  const filled = g.tributes[3]!.name;
  expect(filled.trim().length).toBeGreaterThan(0);
  expect(['Sam', 'Ava']).not.toContain(filled);
  expect(g.tributes.map(t => t.district)).toEqual([1, 1, 2, 2]);
});

test('newGame initial state', () => {
  const g = newGame(defaultSetup(), 1);
  expect(g.day).toBe(1);
  expect(g.time).toBe('morning');
  expect(g.totalTributes).toBe(24);
  expect(g.tributes.every(t => t.alive && t.zone === 'cornucopia' && t.health === 'healthy' && t.inventory.length === 0 && t.allianceId === null)).toBe(true);
  expect(g.over).toBe(false);
});

test('newGame throws on invalid setup', () => {
  expect(() => newGame(resizeSetup(defaultSetup(), 1, 1), 1)).toThrow();
});

test('newGame state survives JSON round-trip', () => {
  const g = newGame(defaultSetup(), 3);
  expect(JSON.parse(JSON.stringify(g))).toEqual(g);
});

test('newGame is deterministic for a seed', () => {
  expect(newGame(defaultSetup(), 11)).toEqual(newGame(defaultSetup(), 11));
});
