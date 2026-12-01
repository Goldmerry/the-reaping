import { test, expect } from 'vitest';
import { resolvePhase } from '../src/engine/phase';
import { turnLength } from '../src/engine/turn';
import type { PhaseEnv } from '../src/engine/select';
import { applyEffects } from '../src/engine/effects';
import { createRng } from '../src/engine/rng';
import type { EventTemplate, GameState, PhaseMode, PhaseRecord, ZoneId } from '../src/engine/types';
import { FLAVOR, KILL, ALLY, TEST_APPROACH, TEST_AFTERMATH_LOOT, TEST_FOLLOWUP, TEST_SPLIT, KILL_BACK } from './fixtures/templates';
import { mkState } from './helpers';

const env = (s: GameState, over: Partial<PhaseEnv> = {}): PhaseEnv => ({
  mode: 'normal', time: 'morning', hazard: null, alive: s.tributes.filter(t => t.alive).length,
  finalAlliance: false, encounterBoost: 0, ...over,
});
const ZONES: ZoneId[] = ['cornucopia', 'forest', 'river', 'hills', 'caves', 'meadow'];
const ENCOUNTER_SET: EventTemplate[] = [FLAVOR, KILL, ALLY, TEST_APPROACH, TEST_AFTERMATH_LOOT];
const PLAIN_FIND: EventTemplate = { id: 'test.plain-find', modes: ['normal'], shape: 'unit', weight: 1, effects: [], text: '{A} finds a stick.' };
const PLAIN_DROP: EventTemplate = { id: 'test.plain-drop', modes: ['normal'], shape: 'unit', weight: 1, effects: [], text: '{A} drops the stick.' };
const SOLO_SET: EventTemplate[] = [FLAVOR, TEST_FOLLOWUP, PLAIN_FIND];
function ally(s: GameState, ids: string[]) {
  applyEffects(s, { effects: [{ kind: 'ally', a: [ids[0]!], b: ids.slice(1) }], vars: {}, deaths: [] }, 0);
}
function armAll(s: GameState) { s.tributes.forEach(t => t.inventory.push('knife')); }
function checkOnce(rec: PhaseRecord) {
  const inUnit = new Map<string, number>(), inEnc = new Map<string, number>();
  rec.sections.forEach((sec, i) => {
    for (const id of [...sec.sideA, ...sec.sideB]) {
      const m = sec.kind === 'unit' ? inUnit : inEnc;
      expect(m.has(id), `${id} twice in ${sec.kind} sections`).toBe(false);
      m.set(id, i);
    }
  });
  for (const [id, ui] of inUnit) {
    const ei = inEnc.get(id);
    if (ei !== undefined) {
      expect(ui).toBeLessThan(ei);
      expect(rec.sections[ei]!.sideA).toContain(id);
    }
  }
}

test('normal-phase turns produce 1–3 solo actions per unit section', () => {
  const lengths = new Set<number>();
  for (let seed = 1; seed <= 50; seed++) {
    const s = mkState(12, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i % 6]!; });
    const rec = resolvePhase(s, env(s), SOLO_SET, createRng(seed));
    expect(rec.sections).toHaveLength(12);
    for (const sec of rec.sections) {
      expect(sec.kind).toBe('unit');
      expect(sec.actions.length).toBeGreaterThanOrEqual(1);
      expect(sec.actions.length).toBeLessThanOrEqual(3);
      expect(sec.actions.every(a => a.step === 'solo')).toBe(true);
      lengths.add(sec.actions.length);
    }
  }
  expect(lengths).toEqual(new Set([1, 2, 3]));
});

test('turnLength distribution', () => {
  const rng = createRng(5);
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) counts[turnLength('normal', rng)]!++;
  expect(Math.abs(counts[1]! / 3000 - 0.30)).toBeLessThan(0.05);
  expect(Math.abs(counts[2]! / 3000 - 0.45)).toBeLessThan(0.05);
  expect(Math.abs(counts[3]! / 3000 - 0.25)).toBeLessThan(0.05);
  for (const m of ['opening', 'feast', 'arena'] as PhaseMode[]) {
    for (let i = 0; i < 50; i++) expect(turnLength(m, rng)).toBe(1);
  }
});

test('opening and feast give exactly one action per unit', () => {
  for (const mode of ['opening', 'feast'] as PhaseMode[]) {
    for (let seed = 1; seed <= 30; seed++) {
      const s = mkState(12, seed);
      const rec = resolvePhase(s, env(s, { mode }), [FLAVOR, KILL], createRng(seed));
      for (const sec of rec.sections) {
        expect(sec.actions).toHaveLength(1);
        expect(sec.actions[0]!.step).toBe(sec.kind === 'encounter' ? 'clash' : 'solo');
      }
    }
  }
});

test('arena follow-ups only use followUp templates and only in unit sections', () => {
  let followUps = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = mkState(10, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i % 6]!; });
    const rec = resolvePhase(s, env(s, { mode: 'arena', hazard: 'wildfire' }), [FLAVOR, KILL, TEST_FOLLOWUP], createRng(seed));
    for (const sec of rec.sections) {
      expect(sec.actions.length).toBeLessThanOrEqual(2);
      if (sec.actions.length === 2) {
        expect(sec.kind).toBe('unit');
        expect(sec.actions[1]!.templateId).toBe('test.followup');
        followUps++;
      }
      expect(sec.actions[0]!.templateId).not.toBe('test.followup');
    }
  }
  expect(followUps).toBeGreaterThan(0);
});

test('an encounter ends both turns and appears once', () => {
  let encounters = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = mkState(12, seed);
    armAll(s);
    const rec = resolvePhase(s, env(s), ENCOUNTER_SET, createRng(seed));
    checkOnce(rec);
    encounters += rec.sections.filter(x => x.kind === 'encounter').length;
  }
  expect(encounters).toBeGreaterThan(0);
});

test('encounter sections have approach? → clash → aftermath? in order', () => {
  const seen = { approach: 0, aftermath: 0 };
  for (let seed = 1; seed <= 80; seed++) {
    const s = mkState(12, seed);
    armAll(s);
    const rec = resolvePhase(s, env(s), ENCOUNTER_SET, createRng(seed));
    for (const sec of rec.sections.filter(x => x.kind === 'encounter')) {
      const steps = sec.actions.map(a => a.step).join(',');
      expect(['clash', 'approach,clash', 'clash,aftermath', 'approach,clash,aftermath']).toContain(steps);
      if (steps.startsWith('approach')) seen.approach++;
      if (steps.endsWith('aftermath')) seen.aftermath++;
    }
  }
  expect(seen.approach).toBeGreaterThan(0);
  expect(seen.aftermath).toBeGreaterThan(0);
});

test('aftermath never has a dead tribute act', () => {
  let checked = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const s = mkState(10, seed);
    armAll(s);
    const rec = resolvePhase(s, env(s), [FLAVOR, KILL, KILL_BACK, TEST_AFTERMATH_LOOT], createRng(seed));
    for (const sec of rec.sections) {
      for (const a of sec.actions.filter(x => x.step === 'aftermath')) {
        // Follow-ups may name the looter by pronoun; then it's side A's (single) tribute.
        const looter = /^(She|He|They) /.test(a.text)
          ? s.tributes.find(t => t.id === sec.sideA[0])
          : s.tributes.find(t => a.text.startsWith(t.name + ' '));
        expect(looter?.alive).toBe(true);
        checked++;
      }
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('alliance-changing action ends the turn', () => {
  let checked = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = mkState(6, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i]!; });
    s.tributes.slice(0, 3).forEach(t => { t.zone = 'forest'; });
    ally(s, ['t0', 't1', 't2']);
    const rec = resolvePhase(s, env(s), [FLAVOR, TEST_SPLIT], createRng(seed));
    for (const sec of rec.sections) {
      const i = sec.actions.findIndex(a => a.templateId === 'test.split');
      if (i >= 0) { expect(i).toBe(sec.actions.length - 1); checked++; }
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('follow-up actions use the pronoun subject', () => {
  let checked = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = mkState(6, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i]!; });
    const rec = resolvePhase(s, env(s), [FLAVOR, TEST_FOLLOWUP], createRng(seed));
    for (const sec of rec.sections.filter(x => x.actions.length > 1)) {
      expect(sec.actions[0]!.text.startsWith('T')).toBe(true);
      for (const a of sec.actions.slice(1)) expect(a.text).toMatch(/^(She|He|They) /);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('phase stops right after the last kill', () => {
  let checked = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = mkState(2, seed);
    armAll(s);
    const rec = resolvePhase(s, env(s), [{ ...KILL, weight: 1e6 }, { ...FLAVOR, weight: 1e-6 }, TEST_AFTERMATH_LOOT], createRng(seed));
    const idx = rec.sections.findIndex(sec => sec.actions.some(a => a.deaths.length > 0));
    if (idx >= 0) {
      expect(rec.sections).toHaveLength(idx + 1);
      expect(rec.sections[idx]!.actions.at(-1)!.deaths.length).toBeGreaterThan(0);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('a section never repeats the same action', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = mkState(12, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i % 6]!; });
    const rec = resolvePhase(s, env(s), SOLO_SET, createRng(seed));
    for (const sec of rec.sections) {
      const ids = sec.actions.map(a => a.templateId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  }
});

test('a single nonbinary subject keeps their name unless the verb agrees with "they"', () => {
  let checked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = mkState(4, seed);
    s.tributes.forEach((t, i) => { t.zone = ZONES[i]!; t.gender = 'nonbinary'; });
    const rec = resolvePhase(s, env(s), [PLAIN_FIND, PLAIN_DROP], createRng(seed));
    for (const sec of rec.sections.filter(x => x.actions.length > 1)) {
      for (const a of sec.actions.slice(1)) expect(a.text).toMatch(/^T[0-9] /);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(0);
});

test('a follow-up that opens with "X and Y" keeps the name', () => {
  const PAIR: EventTemplate = { id: 'test.pair', modes: ['normal'], role: 'approach', shape: 'meet', uSize: [1, 6], vSize: [1, 6], weight: 1, effects: [], text: '{U} and {V} circle each other.' };
  const CLASH: EventTemplate = { id: 'test.pair-clash', modes: ['normal'], shape: 'meet', uSize: [1, 6], vSize: [1, 6], weight: 1, effects: [], text: '{A} and {B} trade insults.' };
  let checked = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const s = mkState(6, seed);
    const rec = resolvePhase(s, env(s), [{ ...FLAVOR, weight: 1e-6 }, PAIR, CLASH], createRng(seed));
    for (const sec of rec.sections.filter(x => x.kind === 'encounter' && x.actions.length > 1)) {
      for (const a of sec.actions.slice(1)) { expect(a.text).not.toMatch(/^(She|He|They) and /); checked++; }
    }
  }
  expect(checked).toBeGreaterThan(0);
});
