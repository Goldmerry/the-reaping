import { test, expect } from 'vitest';
import {
  applyPace, coerceSettings, defaultRules, defaultSettings, effectiveSettings, paceLabel, PACES, resolveRules, rulesFor,
} from '../src/engine/settings';
import { ARENA_IDS } from '../src/engine/arenas';
import { RANDOM_HAZARDS } from '../src/engine/catalog';
import { defaultSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import type { GameSettings } from '../src/engine/types';

const advanced = (patch: Partial<GameSettings['advanced']>, base = defaultSettings()): GameSettings =>
  ({ ...base, mode: 'advanced', advanced: { ...base.advanced, ...patch } });

test('defaultRules matches today', () => {
  expect(defaultRules()).toEqual({
    arena: 'wilds',
    hazards: RANDOM_HAZARDS.map(id => ({ id, weight: 1 })),
    hazardChance: 0.12, killMultiplier: 1, allianceMultiplier: 1, stallPhases: 3, feast: true, shrink: true,
  });
});

test('simple ignores advanced values', () => {
  const s: GameSettings = { ...advanced({ deadliness: 'bloodbath', hazardFrequency: 'chaos', feast: false }), mode: 'simple' };
  expect(effectiveSettings(s)).toEqual({
    hazardFrequency: 'normal', deadliness: 'normal', alliances: 'normal', feast: true, shrink: true, disabledHazards: {},
  });
});

test('simple uses the pace preset', () => {
  const s = { ...defaultSettings(), pace: 'quick' as const };
  expect(effectiveSettings(s).deadliness).toBe(PACES.quick.deadliness);
  expect(effectiveSettings(s).hazardFrequency).toBe(PACES.quick.hazardFrequency);
});

test('paceLabel reads custom', () => {
  const s = advanced({ deadliness: 'brutal', hazardFrequency: 'normal' });
  expect(paceLabel(s)).toBe('custom');
  const q = applyPace(s, 'quick');
  expect(paceLabel(q)).toBe('quick');
  expect(q.pace).toBe('quick');
  expect(q.advanced.deadliness).toBe('brutal');
  expect(q.advanced.hazardFrequency).toBe('often');
});

test('simple mode never reads custom', () => {
  const s = { ...advanced({ deadliness: 'bloodbath' }), mode: 'simple' as const };
  expect(paceLabel(s)).toBe('standard');
});

test('disabled hazards are per arena', () => {
  const eff = effectiveSettings(advanced({ disabledHazards: { frozen: ['blizzard'] } }));
  const plain = effectiveSettings(advanced({}));
  expect(rulesFor('city', eff)).toEqual(rulesFor('city', plain));
  expect(rulesFor('frozen', eff).hazards.map(h => h.id)).not.toContain('blizzard');
  expect(rulesFor('frozen', plain).hazards.map(h => h.id)).toContain('blizzard');
});

test('frequency never gives zero hazard chance', () => {
  expect(rulesFor('wilds', effectiveSettings(advanced({ hazardFrequency: 'never' }))).hazardChance).toBe(0);
});

test('resolveRules rolls only for random', () => {
  const rng = createRng(5);
  const before = { ...rng.state };
  expect(resolveRules(defaultSettings(), rng).arena).toBe('wilds');
  expect(rng.state).toEqual(before);
  const r = resolveRules({ ...defaultSettings(), arena: 'random' }, rng);
  expect(ARENA_IDS).toContain(r.arena);
  expect(rng.state).not.toEqual(before);
});

test('coerceSettings falls back', () => {
  const s = coerceSettings({ arena: 'mars', pace: 'quick', advanced: { deadliness: 7, disabledHazards: { frozen: ['blizzard', 'nope'], mars: ['x'] } } });
  expect(s.arena).toBe('wilds');
  expect(s.pace).toBe('quick');
  expect(s.mode).toBe('simple');
  expect(s.advanced.deadliness).toBe('normal');
  expect(s.advanced.feast).toBe(true);
  expect(s.advanced.disabledHazards).toEqual({ frozen: ['blizzard'] });
  expect(coerceSettings(undefined)).toEqual(defaultSettings());
  expect(coerceSettings({ arena: 'random', mode: 'advanced' }).arena).toBe('random');
});

test('resizeSetup keeps settings', () => {
  expect(defaultSetup().settings).toEqual(defaultSettings());
  const s = { ...defaultSetup(), settings: { ...defaultSettings(), arena: 'frozen' as const } };
  expect(resizeSetup(s, 4, 3).settings.arena).toBe('frozen');
});

test('a Random arena rolls with its full hazard pool, ignoring hidden per-arena toggles', () => {
  const s: GameSettings = { ...advanced({ disabledHazards: { frozen: ['blizzard'], volcanic: ['eruption'], city: ['collapse'], wilds: ['flood'] } }), arena: 'random' };
  for (let seed = 0; seed < 40; seed++) {
    const r = resolveRules(s, createRng(seed));
    expect(r.hazards.map(h => h.id)).toEqual(rulesFor(r.arena, effectiveSettings(advanced({}))).hazards.map(h => h.id));
  }
});
