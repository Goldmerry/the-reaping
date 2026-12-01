import { test, expect } from 'vitest';
import { resolvePhase, } from '../src/engine/phase';
import { optionsFor, unitsOf, type PhaseEnv } from '../src/engine/select';
import { applyEffects } from '../src/engine/effects';
import { createRng } from '../src/engine/rng';
import type { GameState, EventTemplate, ZoneId } from '../src/engine/types';
import { TEST_TEMPLATES, FLAVOR, KILL, ALLY } from './fixtures/templates';
import { mkState, trib } from './helpers';

const env = (s: GameState, over: Partial<PhaseEnv> = {}): PhaseEnv => ({
  mode: 'normal', time: 'morning', hazard: null, alive: s.tributes.filter(t => t.alive).length,
  finalAlliance: false, encounterBoost: 0, ...over,
});
function ally(s: GameState, ids: string[]) {
  applyEffects(s, { effects: [{ kind: 'ally', a: [ids[0]!], b: ids.slice(1) }], vars: {}, deaths: [] }, 0);
}
const acts = (rec: ReturnType<typeof resolvePhase>) => rec.sections.flatMap(s => s.actions);
const appearances = (rec: ReturnType<typeof resolvePhase>) => acts(rec).flatMap(e => e.participants);

test('every living tribute appears, in at most one unit and one encounter section', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = mkState(24, seed);
    const rec = resolvePhase(s, env(s), [FLAVOR, ALLY], createRng(seed));
    const unitIds = rec.sections.filter(x => x.kind === 'unit').flatMap(x => x.sideA);
    const encIds = rec.sections.filter(x => x.kind === 'encounter').flatMap(x => [...x.sideA, ...x.sideB]);
    expect(new Set(unitIds).size).toBe(unitIds.length);
    expect(new Set(encIds).size).toBe(encIds.length);
    expect([...new Set([...unitIds, ...encIds])].sort()).toEqual(s.tributes.map(t => t.id).sort());
  }
});

test('dead tributes never appear', () => {
  const s = mkState(10);
  trib(s, 't3').alive = false;
  trib(s, 't7').alive = false;
  const rec = resolvePhase(s, env(s), TEST_TEMPLATES, createRng(2));
  expect(appearances(rec)).not.toContain('t3');
  expect(appearances(rec)).not.toContain('t7');
});

test('alliance members appear in the same event', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = mkState(12, seed);
    ally(s, ['t0', 't1', 't2']);
    ally(s, ['t5', 't6']);
    const rec = resolvePhase(s, env(s), [FLAVOR, ALLY], createRng(seed));
    const evOf = (id: string) => acts(rec).findIndex(e => e.participants.includes(id));
    expect(evOf('t1')).toBe(evOf('t0'));
    expect(evOf('t2')).toBe(evOf('t0'));
    expect(evOf('t6')).toBe(evOf('t5'));
  }
});

test('meet only pairs units in the same zone', () => {
  const zones: ZoneId[] = ['cornucopia', 'forest', 'river', 'hills', 'caves', 'meadow'];
  const s = mkState(6);
  s.tributes.forEach((t, i) => { t.zone = zones[i]!; });
  const rec = resolvePhase(s, env(s), TEST_TEMPLATES, createRng(4));
  expect(acts(rec).every(e => e.participants.length === 1)).toBe(true);
});

test('never kills the last tribute', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = mkState(2, seed);
    resolvePhase(s, env(s), [FLAVOR, KILL], createRng(seed));
    expect(s.tributes.filter(t => t.alive).length).toBeGreaterThanOrEqual(1);
  }
});

test('phase stops when one remains', () => {
  const heavyKill: EventTemplate = { ...KILL, weight: 1e6 };
  let checked = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const s = mkState(2, seed);
    const rec = resolvePhase(s, env(s), [FLAVOR, heavyKill], createRng(seed));
    if (rec.deaths.length === 1) {
      expect(acts(rec)).toHaveLength(1);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('records deaths, text and participants', () => {
  const s = mkState(2);
  const rec = resolvePhase(s, env(s), [{ ...KILL, weight: 1e9 }, { ...FLAVOR, weight: 1e-9 }], createRng(1));
  const ev = acts(rec)[0]!;
  expect(ev.templateId).toBe('test.kill');
  expect(ev.deaths).toHaveLength(1);
  expect(ev.text).toMatch(/^T\d kills T\d\.$/);
  expect(rec.deaths).toEqual(ev.deaths);
  expect(trib(s, ev.deaths[0]!).death?.phaseIndex).toBe(0);
});

test('finalAlliance restricts to finalBreak templates', () => {
  const s = mkState(3);
  ally(s, ['t0', 't1', 't2']);
  const rec = resolvePhase(s, env(s, { finalAlliance: true }), TEST_TEMPLATES, createRng(1));
  expect(acts(rec).map(e => e.templateId)).toEqual(['test.final']);
});

test('finalBreak templates are not used otherwise', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = mkState(6, seed);
    ally(s, ['t0', 't1', 't2']);
    const rec = resolvePhase(s, env(s), TEST_TEMPLATES, createRng(seed));
    expect(acts(rec).map(e => e.templateId)).not.toContain('test.final');
  }
});

test('unitsOf groups alliances and solos', () => {
  const s = mkState(4);
  ally(s, ['t1', 't2']);
  expect(unitsOf(s).map(u => [...u].sort()).sort()).toEqual([['t0'], ['t1', 't2'], ['t3']]);
});

test('throws when a unit has no eligible option', () => {
  const s = mkState(2);
  expect(() => resolvePhase(s, env(s), [], createRng(1))).toThrow(/No eligible event/);
});

test('meet weight is shared across partners, capped at 3 partners worth', () => {
  const plainMeet: EventTemplate = { ...ALLY, when: undefined, tags: [], vSize: [1, 6], uSize: [1, 6], effects: [] };
  for (const n of [1, 2, 3, 10, 20]) {
    const s = mkState(n + 1);
    const partners = s.tributes.slice(1).map(t => [t.id]);
    const opts = optionsFor(s, ['t0'], partners, env(s), [plainMeet], createRng(1));
    const total = opts.reduce((sum, o) => sum + o.weight, 0);
    expect(total).toBeCloseTo(Math.min(n, 3), 6);
  }
});
