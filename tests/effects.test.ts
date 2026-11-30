import { test, expect } from 'vitest';
import { planEffects, applyEffects, type Binding } from '../src/engine/effects';
import { createRng } from '../src/engine/rng';
import type { Effect, EventTemplate, GameState } from '../src/engine/types';
import { WEAPONS } from '../src/engine/catalog';
import { mkState, trib } from './helpers';

function tpl(effects: Effect[]): EventTemplate {
  return { id: 'test.t', modes: ['normal'], shape: 'meet', weight: 1, effects, text: '' };
}
function run(state: GameState, effects: Effect[], b: Binding, seed = 1) {
  const planned = planEffects(state, tpl(effects), b, createRng(seed));
  applyEffects(state, planned, 0);
  return planned;
}
const solo = (a: string, b?: string): Binding => ({ U: [a], V: b ? [b] : [], roles: b ? { A: a, B: b } : { A: a } });
function allyAll(state: GameState, ids: string[]) {
  for (let i = 1; i < ids.length; i++) {
    const allianceMembers = state.tributes.filter(t => t.allianceId && t.allianceId === trib(state, ids[0]!).allianceId).map(t => t.id);
    const U = allianceMembers.length > 0 ? allianceMembers : [ids[0]!];
    run(state, [{ kind: 'ally', a: 'U', b: 'V' }], { U, V: [ids[i]!], roles: {} });
  }
}

test('kill records death, killer kills, and grudges for victim\'s allies', () => {
  const s = mkState(4);
  allyAll(s, ['t1', 't2']);
  const p = run(s, [{ kind: 'kill', who: 'B', by: 'A', cause: 'speared' }], solo('t0', 't1'));
  expect(p.deaths).toEqual(['t1']);
  expect(trib(s, 't1').alive).toBe(false);
  expect(trib(s, 't1').death).toMatchObject({ day: 1, time: 'morning', cause: 'speared', killerId: 't0', phaseIndex: 0 });
  expect(trib(s, 't0').kills).toEqual(['t1']);
  expect(trib(s, 't2').grudges).toEqual(['t0']);
});

test('kill shrinking alliance to 1 ends it with reason death', () => {
  const s = mkState(3);
  allyAll(s, ['t1', 't2']);
  run(s, [{ kind: 'kill', who: 'B', by: 'A', cause: 'x' }], solo('t0', 't1'));
  expect(s.alliances[0]?.ended?.reason).toBe('death');
  expect(trib(s, 't2').allianceId).toBeNull();
  expect(s.alliances[0]?.members).toEqual(['t2']);
});

test('betrayal kill ends alliance with reason betrayal', () => {
  const s = mkState(3);
  allyAll(s, ['t0', 't1']);
  run(s, [{ kind: 'kill', who: 'B', by: 'A', cause: 'betrayed' }], { U: ['t0', 't1'], V: [], roles: { A: 't0', B: 't1' } });
  expect(s.alliances[0]?.ended?.reason).toBe('betrayal');
  expect(trib(s, 't0').allianceId).toBeNull();
});

test('betrayal in a larger alliance expels the betrayer; the rest stay allied with a grudge', () => {
  const s = mkState(4);
  allyAll(s, ['t0', 't1', 't2', 't3']);
  run(s, [{ kind: 'kill', who: 'B', by: 'A', cause: 'betrayed' }], { U: ['t0', 't1', 't2', 't3'], V: [], roles: { A: 't0', B: 't1' } });
  expect(trib(s, 't0').allianceId).toBeNull();
  expect(trib(s, 't2').allianceId).toBe(trib(s, 't3').allianceId);
  expect(trib(s, 't2').allianceId).not.toBeNull();
  expect(trib(s, 't2').grudges).toContain('t0');
});

test('injure steps healthy→injured→critical and heal resets', () => {
  const s = mkState(2);
  run(s, [{ kind: 'injure', who: 'A' }], solo('t0'));
  expect(trib(s, 't0').health).toBe('injured');
  run(s, [{ kind: 'injure', who: 'A' }], solo('t0'));
  expect(trib(s, 't0').health).toBe('critical');
  run(s, [{ kind: 'injure', who: 'A', steps: 2 }], solo('t0'));
  expect(trib(s, 't0').health).toBe('critical');
  run(s, [{ kind: 'heal', who: 'A' }], solo('t0'));
  expect(trib(s, 't0').health).toBe('healthy');
  run(s, [{ kind: 'injure', who: 'A', steps: 2 }], solo('t0'));
  expect(trib(s, 't0').health).toBe('critical');
});

test('give randomWeapon adds a weapon and sets vars.item', () => {
  const s = mkState(2);
  const p = run(s, [{ kind: 'give', who: 'A', item: 'randomWeapon' }], solo('t0'));
  const inv = trib(s, 't0').inventory;
  expect(inv).toHaveLength(1);
  expect(WEAPONS).toContain(inv[0]);
  expect(p.vars.item).toBeTruthy();
});

test('take moves the item and sets vars.item', () => {
  const s = mkState(2);
  trib(s, 't1').inventory.push('bow');
  const p = run(s, [{ kind: 'take', from: 'B', to: 'A', item: 'anyWeapon' }], solo('t0', 't1'));
  expect(trib(s, 't0').inventory).toEqual(['bow']);
  expect(trib(s, 't1').inventory).toEqual([]);
  expect(p.vars.item).toBe('bow');
});

test('take to null destroys the item', () => {
  const s = mkState(2);
  trib(s, 't0').inventory.push('rope');
  run(s, [{ kind: 'take', from: 'A', to: null, item: 'rope' }], solo('t0'));
  expect(trib(s, 't0').inventory).toEqual([]);
});

test('take with no matching item throws', () => {
  const s = mkState(2);
  expect(() => planEffects(s, tpl([{ kind: 'take', from: 'B', to: 'A', item: 'anyWeapon' }]), solo('t0', 't1'), createRng(1))).toThrow();
});

test('consume food resets hunger and removes one food', () => {
  const s = mkState(2);
  const t = trib(s, 't0');
  t.inventory.push('food', 'food');
  t.hunger = 7;
  run(s, [{ kind: 'consume', who: 'A', item: 'food' }], solo('t0'));
  expect(t.inventory).toEqual(['food']);
  expect(t.hunger).toBe(0);
});

test('eat and drink reset hunger and thirst for a unit', () => {
  const s = mkState(2);
  for (const t of s.tributes) { t.hunger = 5; t.thirst = 5; }
  run(s, [{ kind: 'eat', who: 'U' }, { kind: 'drink', who: 'U' }], { U: ['t0', 't1'], V: [], roles: {} });
  expect(s.tributes.every(t => t.hunger === 0 && t.thirst === 0)).toBe(true);
});

test('move U picks a different zone and sets vars.zone', () => {
  for (let seed = 1; seed < 20; seed++) {
    const s = mkState(2);
    const p = run(s, [{ kind: 'move', who: 'U' }], solo('t0'), seed);
    expect(trib(s, 't0').zone).not.toBe('cornucopia');
    expect(p.vars.zone).toMatch(/^the /);
  }
});

test('move to a fixed zone', () => {
  const s = mkState(2);
  run(s, [{ kind: 'move', who: 'UV', to: 'caves' }], solo('t0', 't1'));
  expect(s.tributes.map(t => t.zone)).toEqual(['caves', 'caves']);
});

test('ally merges two solos into a new alliance with both members', () => {
  const s = mkState(2);
  run(s, [{ kind: 'ally', a: 'U', b: 'V' }], solo('t0', 't1'));
  expect(s.alliances).toHaveLength(1);
  expect(s.alliances[0]).toMatchObject({ id: 'a0', members: ['t0', 't1'], everMembers: ['t0', 't1'], formedDay: 1, formedTime: 'morning', ended: null });
  expect(trib(s, 't0').allianceId).toBe('a0');
  expect(trib(s, 't1').allianceId).toBe('a0');
});

test('ally merges solo into existing alliance', () => {
  const s = mkState(3);
  allyAll(s, ['t0', 't1']);
  run(s, [{ kind: 'ally', a: 'U', b: 'V' }], { U: ['t0', 't1'], V: ['t2'], roles: {} });
  expect(s.alliances).toHaveLength(1);
  expect(s.alliances[0]?.members).toEqual(['t0', 't1', 't2']);
});

test('ally over 6 members throws', () => {
  const s = mkState(7);
  allyAll(s, ['t0', 't1', 't2', 't3', 't4', 't5']);
  expect(() => run(s, [{ kind: 'ally', a: 'U', b: 'V' }], { U: ['t0', 't1', 't2', 't3', 't4', 't5'], V: ['t6'], roles: {} })).toThrow();
});

test('leave drops member and ends alliance below 2', () => {
  const s = mkState(3);
  allyAll(s, ['t0', 't1', 't2']);
  run(s, [{ kind: 'leave', who: 'A', reason: 'quarrel' }], { U: ['t0', 't1', 't2'], V: [], roles: { A: 't2' } });
  expect(trib(s, 't2').allianceId).toBeNull();
  expect(s.alliances[0]?.ended).toBeNull();
  run(s, [{ kind: 'leave', who: 'A', reason: 'quarrel' }], { U: ['t0', 't1'], V: [], roles: { A: 't1' } });
  expect(s.alliances[0]?.ended?.reason).toBe('quarrel');
  expect(trib(s, 't0').allianceId).toBeNull();
});

test('disband ends the alliance for everyone', () => {
  const s = mkState(3);
  allyAll(s, ['t0', 't1', 't2']);
  run(s, [{ kind: 'disband', who: 'U', reason: 'split' }], { U: ['t0', 't1', 't2'], V: [], roles: {} });
  expect(s.alliances[0]?.ended?.reason).toBe('split');
  expect(s.tributes.every(t => t.allianceId === null)).toBe(true);
});

test('grudge adds holder grudges', () => {
  const s = mkState(2);
  run(s, [{ kind: 'grudge', holder: 'B', against: 'A' }], solo('t0', 't1'));
  expect(trib(s, 't1').grudges).toEqual(['t0']);
});

test('item vars include an article form', () => {
  const s = mkState(2);
  const p = run(s, [{ kind: 'give', who: 'A', item: 'axe' }], solo('t0'));
  expect(p.vars.item).toBe('axe');
  expect(p.vars.aItem).toBe('an axe');
  const q = run(s, [{ kind: 'give', who: 'A', item: 'rope' }], solo('t0'));
  expect(q.vars.aItem).toBe('a coil of rope');
});

test('move a single role leaves the rest of the unit in place', () => {
  const s = mkState(3);
  allyAll(s, ['t0', 't1', 't2']);
  run(s, [{ kind: 'leave', who: 'A', reason: 'split' }, { kind: 'move', who: 'A', to: 'caves' }], { U: ['t0', 't1', 't2'], V: [], roles: { A: 't1' } });
  expect(s.tributes.map(t => t.zone)).toEqual(['cornucopia', 'caves', 'cornucopia']);
});

test('mourning needs an ally who actually died, not just any grudge', async () => {
  const { ALL_TEMPLATES } = await import('../src/engine/events');
  const { makeCtx } = await import('../src/engine/select');
  const mourn = ALL_TEMPLATES.find(t => t.id === 'social.mourn')!;
  const s = mkState(4);
  const env = { mode: 'normal' as const, time: 'morning' as const, hazard: null, alive: 4, finalAlliance: false, encounterBoost: 0 };
  trib(s, 't0').grudges.push('t1'); // e.g. from a theft or quarrel
  expect(mourn.when!(makeCtx(s, env, { U: ['t0'], V: [], roles: { A: 't0' } }))).toBe(false);
  allyAll(s, ['t0', 't2']);
  run(s, [{ kind: 'kill', who: 'B', by: 'A', cause: 'x' }], solo('t3', 't2'));
  expect(mourn.when!(makeCtx(s, env, { U: ['t0'], V: [], roles: { A: 't0' } }))).toBe(true);
});
