import { test, expect } from 'vitest';
import { leadingSubject, nameList, render, type TextSubject } from '../src/engine/text';
import { ZONES, ITEMS, WEAPONS, SUPPLIES, HAZARDS } from '../src/engine/catalog';

const ava: TextSubject = { names: ['Ava'], gender: 'female', firstWeapon: 'spear' };
const sam: TextSubject = { names: ['Sam'], gender: 'nonbinary', firstWeapon: null };
const grp: TextSubject = { names: ['Ava', 'Kai', 'Mira'], gender: null, firstWeapon: null };

test('name lists', () => {
  expect(nameList(['A'])).toBe('A');
  expect(nameList(['A', 'B'])).toBe('A and B');
  expect(nameList(['A', 'B', 'C'])).toBe('A, B and C');
});

test('pronouns per gender', () => {
  expect(render('{A} grabs {A.their} pack.', { A: ava }, {})).toBe('Ava grabs her pack.');
  expect(render('{A.They} {A|runs|run}.', { A: sam }, {})).toBe('They run.');
  expect(render('{A.They} {A|hides|hide} {A.themself}.', { A: { ...ava, gender: 'male' } }, {})).toBe('He hides himself.');
  expect(render('{A} sees {A.them}; the bag is {A.theirs}.', { A: ava }, {})).toBe('Ava sees her; the bag is hers.');
  expect(render('{U.They} rest {U.themself}.', { U: grp }, {})).toBe('They rest themselves.');
});

test('name agreement vs pronoun agreement', () => {
  expect(render('{A} {A#searches|search}.', { A: sam }, {})).toBe('Sam searches.');
  expect(render('{U} {U#search|search} the river; {U.they} {U|finds|find} fish.', { U: grp }, {}))
    .toBe('Ava, Kai and Mira search the river; they find fish.');
  expect(render('{U} {U#is|are} tired.', { U: grp }, {})).toBe('Ava, Kai and Mira are tired.');
});

test('weapon and vars', () => {
  expect(render('{A} sharpens {A.their} {A.weapon} near {zone}.', { A: ava }, { zone: 'the river' }))
    .toBe('Ava sharpens her spear near the river.');
});

test('first character is capitalized', () => {
  expect(render('{A.their} pack is empty.', { A: ava }, {})).toBe('Her pack is empty.');
});

test('unresolved placeholders throw', () => {
  expect(() => render('{B} waves.', { A: ava }, {})).toThrow();
  expect(() => render('{A.weapon}', { A: sam }, {})).toThrow();
  expect(() => render('{item}', { A: ava }, {})).toThrow();
  expect(() => render('{A.bogus}', { A: ava }, {})).toThrow();
});

test('catalog is complete', () => {
  expect(Object.keys(ZONES)).toEqual(['cornucopia', 'forest', 'river', 'hills', 'caves', 'meadow']);
  for (const w of WEAPONS) expect(ITEMS[w].kind).toBe('weapon');
  for (const s of SUPPLIES) expect(ITEMS[s].kind).toBe('supply');
  expect(HAZARDS.convergence.moveAllTo).toBe('cornucopia');
  expect(HAZARDS.flood.moveAllTo).toBe('hills');
  expect(HAZARDS.wildfire.moveAllTo).toBeNull();
});

test('pronoun subject replaces the leading name', () => {
  expect(render('{A} spots smoke near {zone}.', { A: ava }, { zone: 'the river' }, { pronounSubject: 'A' })).toBe('She spots smoke near the river.');
});

test('pronoun subject switches name agreement to pronoun agreement', () => {
  expect(render('{A} {A#searches|search} the bank.', { A: sam }, {}, { pronounSubject: 'A' })).toBe('They search the bank.');
  expect(render('{U} {U#rests|rest}.', { U: grp }, {}, { pronounSubject: 'U' })).toBe('They rest.');
  expect(render('{A} sees {B}.', { A: ava, B: sam }, {}, { pronounSubject: 'A' })).toBe('She sees Sam.');
});

test('leadingSubject', () => {
  expect(leadingSubject('{A} climbs.')).toBe('A');
  expect(leadingSubject('{U#rests|rest}')).toBe('U');
  expect(leadingSubject('{A.their} pack is empty.')).toBe('A');
  expect(leadingSubject('A cold rain falls on {U}.')).toBeNull();
  expect(leadingSubject('{zone} is quiet.')).toBeNull();
  expect(leadingSubject("{A}'s wound turns red.")).toBeNull();
});

test('pronoun subject replaces only the first mention', () => {
  expect(render('{A} charges {B}. {A} barely escapes.', { A: ava, B: sam }, {}, { pronounSubject: 'A' }))
    .toBe('She charges Sam. Ava barely escapes.');
});
