import { test, expect } from 'vitest';
import { createRng, rngFromState } from '../src/engine/rng';

test('same seed gives same sequence', () => {
  const a = createRng(42), b = createRng(42);
  expect([...Array(5)].map(() => a.next())).toEqual([...Array(5)].map(() => b.next()));
});

test('different seeds give different sequences', () => {
  const a = createRng(1), b = createRng(2);
  expect([...Array(5)].map(() => a.next())).not.toEqual([...Array(5)].map(() => b.next()));
});

test('state round-trips through JSON mid-sequence', () => {
  const a = createRng(7); a.next(); a.next();
  const b = rngFromState(JSON.parse(JSON.stringify(a.state)));
  expect([...Array(10)].map(() => b.next())).toEqual([...Array(10)].map(() => a.next()));
});

test('next is in [0, 1)', () => {
  const r = createRng(9);
  for (let i = 0; i < 1000; i++) { const v = r.next(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
});

test('int is inclusive and in range', () => {
  const r = createRng(1); const seen = new Set<number>();
  for (let i = 0; i < 2000; i++) { const v = r.int(1, 3); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(3); seen.add(v); }
  expect(seen).toEqual(new Set([1, 2, 3]));
});

test('weighted never picks zero-weight items', () => {
  const r = createRng(3);
  for (let i = 0; i < 500; i++) expect(r.weighted(['x', 'y'], t => (t === 'x' ? 0 : 1))).toBe('y');
});

test('weighted throws when all weights are zero', () => {
  expect(() => createRng(3).weighted(['x'], () => 0)).toThrow();
});

test('pick throws on empty', () => expect(() => createRng(1).pick([])).toThrow());

test('shuffle keeps the same elements', () => {
  const arr = [1, 2, 3, 4, 5, 6];
  expect([...createRng(5).shuffle([...arr])].sort()).toEqual(arr);
});
