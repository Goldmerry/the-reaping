import { test, expect } from 'vitest';
import {
  ARENA_IDS, ARENAS, availableIn, causeFor, hazardIntro, hazardName, templateText, zoneName,
} from '../src/engine/arenas';
import { HAZARDS, RANDOM_HAZARDS, ZONE_IDS } from '../src/engine/catalog';
import type { EventTemplate } from '../src/engine/types';

const tpl = (patch: Partial<EventTemplate>): EventTemplate =>
  ({ id: 'x.y', modes: ['normal'], shape: 'unit', weight: 1, effects: [], text: '{A} {A#rests|rest}.', ...patch });

test('every arena names all six zones, cornucopia stays the Cornucopia', () => {
  for (const a of ARENA_IDS) {
    for (const z of ZONE_IDS) expect(zoneName(a, z).length).toBeGreaterThan(0);
    expect(zoneName(a, 'cornucopia')).toBe('the Cornucopia');
    expect(new Set(ZONE_IDS.map(z => zoneName(a, z))).size).toBe(ZONE_IDS.length);
  }
  expect(zoneName('frozen', 'river')).toBe('the frozen lake');
  expect(zoneName('city', 'hills')).toBe('the rooftops');
  expect(zoneName('wilds', 'forest')).toBe('the forest');
});

test('wilds pool order equals RANDOM_HAZARDS', () => {
  expect(ARENAS.wilds.hazards.map(h => h.id)).toEqual(RANDOM_HAZARDS);
});

test("pools never contain the spec's excluded hazards", () => {
  const ids = (a: keyof typeof ARENAS) => ARENAS[a].hazards.map(h => h.id);
  for (const h of ['wildfire', 'flood', 'quake'] as const) expect(ids('frozen')).not.toContain(h);
  for (const h of ['freeze', 'flood'] as const) expect(ids('volcanic')).not.toContain(h);
  for (const h of ['freeze', 'flood', 'quake'] as const) expect(ids('city')).not.toContain(h);
  for (const a of ARENA_IDS) expect(ids(a)).not.toContain('convergence');
});

test('availableIn honours arenas and null text', () => {
  expect(availableIn(tpl({}), 'frozen')).toBe(true);
  expect(availableIn(tpl({ arenas: ['city'] }), 'frozen')).toBe(false);
  expect(availableIn(tpl({ arenas: ['city'] }), 'city')).toBe(true);
  expect(availableIn(tpl({ arenaText: { frozen: null } }), 'frozen')).toBe(false);
  expect(availableIn(tpl({ arenaText: { frozen: null } }), 'wilds')).toBe(true);
});

test('templateText falls back to text', () => {
  const t = tpl({ arenaText: { frozen: '{A} {A#shivers|shiver}.' } });
  expect(templateText(t, 'frozen')).toBe('{A} {A#shivers|shiver}.');
  expect(templateText(t, 'city')).toBe('{A} {A#rests|rest}.');
});

test('hazardName uses skins', () => {
  expect(hazardName('frozen', 'mutts')).toBe('White Wolves');
  expect(hazardName('city', 'fog')).toBe('Toxic Smog');
  expect(hazardName('wilds', 'mutts')).toBe(HAZARDS.mutts.name);
  expect(hazardIntro('wilds', 'fog')).toBe(HAZARDS.fog.intro);
  expect(hazardIntro('frozen', 'fog')).not.toBe(HAZARDS.fog.intro);
  expect(hazardIntro('wilds', 'convergence')).toBe(HAZARDS.convergence.intro);
});

test('causeFor maps only listed causes', () => {
  expect(causeFor('wilds', 'stabbed')).toBe('stabbed');
});

test('every arena has intros and a setup blurb', () => {
  for (const a of ARENA_IDS) {
    const d = ARENAS[a];
    for (const s of [d.blurb, d.openingIntro, d.feastIntro, d.convergenceIntro]) expect(s.length).toBeGreaterThan(10);
  }
});
