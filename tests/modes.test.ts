import { test, expect } from 'vitest';
import { choosePhaseEnv, applyPassive } from '../src/engine/modes';
import { advance, isOver, newGame } from '../src/engine/game';
import { getStats } from '../src/engine/stats';
import { createRng } from '../src/engine/rng';
import { defaultSetup } from '../src/engine/setup';
import type { GameState } from '../src/engine/types';
import { TEST_TEMPLATES, FLAVOR } from './fixtures/templates';
import { mkState, trib } from './helpers';

function playOut(s: GameState) {
  let guard = 0;
  while (!isOver(s)) {
    advance(s, TEST_TEMPLATES);
    if (++guard > 500) throw new Error('game did not end');
  }
  return s;
}

test('day 1 morning is opening', () => {
  const s = mkState(4);
  const env = choosePhaseEnv(s, createRng(1));
  expect(env.mode).toBe('opening');
  expect(env.title).toBe('The Cornucopia');
});

test('normal phase titles', () => {
  const s = mkState(4);
  s.day = 2; s.time = 'afternoon'; s.lastMode = 'arena';
  const env = choosePhaseEnv(s, createRng(1));
  expect(env.mode).toBe('normal');
  expect(env.title).toBe('Day 2 · Afternoon');
});

test('final alliance is detected', () => {
  const s = mkState(3);
  s.day = 2;
  for (const t of s.tributes) t.allianceId = 'a0';
  s.alliances.push({ id: 'a0', members: ['t0', 't1', 't2'], everMembers: ['t0', 't1', 't2'], formedDay: 1, formedTime: 'morning', ended: null });
  expect(choosePhaseEnv(s, createRng(1)).finalAlliance).toBe(true);
});

test('games with test templates always end with one victor', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = playOut(newGame(defaultSetup(), seed));
    expect(s.tributes.filter(t => t.alive)).toHaveLength(1);
    expect(s.victorId).toBe(s.tributes.find(t => t.alive)?.id);
  }
});

test('no two arena phases in a row', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = playOut(newGame(defaultSetup(), seed));
    for (let i = 1; i < s.log.length; i++) {
      expect(s.log[i - 1]!.mode === 'arena' && s.log[i]!.mode === 'arena').toBe(false);
    }
  }
});

test('convergence after 3 phases with no death moves everyone to the cornucopia', () => {
  const s = mkState(6);
  s.day = 3; s.time = 'morning'; s.phasesSinceDeath = 3; s.lastMode = 'normal';
  s.tributes.forEach(t => { t.zone = 'forest'; });
  const rec = advance(s, [FLAVOR]);
  expect(rec.mode).toBe('arena');
  expect(rec.hazard).toBe('convergence');
  expect(rec.intro).toBeTruthy();
  expect(s.tributes.every(t => t.zone === 'cornucopia')).toBe(true);
  expect(s.convergenceBoost).toBe(3);
});

test('feast happens at most once and only when living ≤ ceil(total/3)', () => {
  let feasts = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = playOut(newGame(defaultSetup(), seed));
    const feastIdx = s.log.map((r, i) => (r.mode === 'feast' ? i : -1)).filter(i => i >= 0);
    expect(feastIdx.length).toBeLessThanOrEqual(1);
    for (const i of feastIdx) {
      const deadBefore = s.log.slice(0, i).reduce((n, r) => n + r.deaths.length, 0);
      const alive = s.totalTributes - deadBefore;
      expect(alive).toBeLessThanOrEqual(Math.ceil(s.totalTributes / 3));
      expect(alive).toBeGreaterThanOrEqual(3);
      expect(s.log[i]!.time).toBe('morning');
      feasts++;
    }
  }
  expect(feasts).toBeGreaterThan(0);
});

test('passive increments hunger and thirst and resets thirst at the river', () => {
  const s = mkState(2);
  trib(s, 't1').zone = 'river';
  applyPassive(s, 'normal', createRng(1));
  expect(trib(s, 't0')).toMatchObject({ hunger: 1, thirst: 1 });
  expect(trib(s, 't1')).toMatchObject({ hunger: 1, thirst: 0 });
});

test('passive uses carried water and food when needed', () => {
  const s = mkState(2);
  const t = trib(s, 't0');
  t.inventory.push('water', 'food');
  t.thirst = 3; t.hunger = 5;
  applyPassive(s, 'normal', createRng(1));
  expect(t.thirst).toBe(0);
  expect(t.hunger).toBe(0);
  expect(t.inventory).toEqual([]);
});

test('passive does nothing in the opening', () => {
  const s = mkState(2);
  applyPassive(s, 'opening', createRng(1));
  expect(trib(s, 't0')).toMatchObject({ hunger: 0, thirst: 0 });
});

test('passive never kills', () => {
  const s = mkState(2);
  const t = trib(s, 't0');
  t.health = 'critical'; t.hunger = 50; t.thirst = 50;
  const rng = createRng(1);
  for (let i = 0; i < 100; i++) applyPassive(s, 'normal', rng);
  expect(s.tributes.every(x => x.alive)).toBe(true);
});

test('advance throws once over', () => {
  const s = playOut(newGame(defaultSetup(), 1));
  expect(() => advance(s, TEST_TEMPLATES)).toThrow();
});

test('time advances morning → afternoon → night → next day', () => {
  const s = newGame(defaultSetup(), 2);
  advance(s, TEST_TEMPLATES);
  expect([s.day, s.time]).toEqual([1, 'afternoon']);
  advance(s, TEST_TEMPLATES);
  expect([s.day, s.time]).toEqual([1, 'night']);
  advance(s, TEST_TEMPLATES);
  expect([s.day, s.time]).toEqual([2, 'morning']);
});

test('saved mid-game state resumes identically', () => {
  for (const seed of [3, 17, 99]) {
    const a = playOut(newGame(defaultSetup(), seed));
    const b = newGame(defaultSetup(), seed);
    for (let i = 0; i < 5; i++) advance(b, TEST_TEMPLATES);
    const restored = playOut(JSON.parse(JSON.stringify(b)) as GameState);
    expect(restored.log).toEqual(a.log);
    expect(restored.victorId).toBe(a.victorId);
  }
});

test('stats placements are complete, unique and victor is first', () => {
  const s = playOut(newGame(defaultSetup(), 5));
  const st = getStats(s);
  expect(st.victorId).toBe(s.victorId);
  expect(st.placements).toHaveLength(24);
  expect(st.placements[0]).toMatchObject({ id: s.victorId, place: 1, killerId: null, cause: null });
  expect(new Set(st.placements.map(p => p.id)).size).toBe(24);
  expect(st.placements.map(p => p.place)).toEqual([...Array(24)].map((_, i) => i + 1));
  expect(st.days).toBe(s.log[s.log.length - 1]!.day);
  // Later deaths place higher.
  const order = st.placements.slice(1).map(p => trib(s, p.id).death!.phaseIndex);
  expect([...order].sort((x, y) => y - x)).toEqual(order);
  const day1 = st.placements.find(p => p.day === 1);
  if (day1) expect(day1.daysSurvived).toBe(0);
  expect(st.placements[0]!.daysSurvived).toBe(st.days);
});

test('getStats throws before the end', () => {
  expect(() => getStats(mkState(3))).toThrow();
});

test('the feast gathers every living tribute at the cornucopia', () => {
  const s = mkState(9);
  for (const t of s.tributes.slice(3)) t.alive = false;
  s.day = 3; s.time = 'morning'; s.lastMode = 'normal';
  s.tributes.forEach(t => { t.zone = 'forest'; });
  const rec = advance(s, [FLAVOR]);
  expect(rec.mode).toBe('feast');
  expect(s.tributes.filter(t => t.alive).every(t => t.zone === 'cornucopia')).toBe(true);
});

// ---- Arena rules ----

/** An Rng wrapper that records `chance` probabilities. */
function spyRng(seed: number) {
  const inner = createRng(seed);
  const chances: number[] = [];
  const rng = { ...inner, state: inner.state, chance: (p: number) => { chances.push(p); return inner.chance(p); } };
  return { rng: rng as typeof inner, chances };
}

test('empty pool never rolls a hazard', () => {
  for (let seed = 0; seed < 200; seed++) {
    const s = mkState(4, seed);
    s.rules = { ...s.rules, hazards: [] };
    s.day = 2 + (seed % 5); s.time = 'afternoon'; s.lastMode = 'normal';
    const { rng, chances } = spyRng(seed);
    const env = choosePhaseEnv(s, rng);
    expect(env.mode).toBe('normal');
    expect(chances).toEqual([]);
  }
});

test('hazard chance zero never rolls a hazard', () => {
  const s = mkState(4, 3);
  s.rules = { ...s.rules, hazardChance: 0 };
  s.day = 3; s.time = 'afternoon'; s.lastMode = 'normal';
  const { rng, chances } = spyRng(3);
  expect(choosePhaseEnv(s, rng).mode).toBe('normal');
  expect(chances).toEqual([]);
});

test('feast off skips the Feast', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = newGame(defaultSetup(), seed);
    s.rules = { ...s.rules, feast: false };
    playOut(s);
    expect(s.log.some(r => r.mode === 'feast')).toBe(false);
  }
});

test('shrink off: no stall convergence, but still from Day 30', () => {
  const s = mkState(4);
  s.rules = { ...s.rules, shrink: false };
  s.day = 5; s.time = 'afternoon'; s.lastMode = 'normal'; s.phasesSinceDeath = 10;
  s.rules.hazards = [];
  expect(choosePhaseEnv(s, createRng(1)).hazard).toBe(null);
  s.day = 30;
  expect(choosePhaseEnv(s, createRng(1)).hazard).toBe('convergence');
});

test('stall phases follow the rules', () => {
  const s = mkState(4);
  s.rules = { ...s.rules, stallPhases: 5, hazards: [] };
  s.day = 3; s.time = 'afternoon'; s.lastMode = 'normal'; s.phasesSinceDeath = 3;
  expect(choosePhaseEnv(s, createRng(1)).hazard).toBe(null);
  s.phasesSinceDeath = 5;
  expect(choosePhaseEnv(s, createRng(1)).hazard).toBe('convergence');
});

test('frozen titles and intros use skin names', () => {
  const s = mkState(4);
  s.rules = { ...s.rules, arena: 'frozen', hazards: [{ id: 'mutts', weight: 1 }], hazardChance: 1 };
  s.day = 3; s.time = 'afternoon'; s.lastMode = 'normal';
  const env = choosePhaseEnv(s, createRng(1));
  expect(env.hazard).toBe('mutts');
  expect(env.title).toBe('Arena Event: White Wolves');
});

test('the opening announces the arena', () => {
  const s = mkState(4);
  s.rules = { ...s.rules, arena: 'volcanic' };
  const env = choosePhaseEnv(s, createRng(1));
  expect(env.intro).toBeTruthy();
  expect(env.intro).not.toBe(choosePhaseEnv(mkState(4), createRng(1)).intro);
});

test('{zone} in moves uses the arena zone names', () => {
  let texts = '';
  for (let seed = 1; seed <= 10; seed++) {
    const s = newGame(defaultSetup(), seed);
    s.rules = { ...s.rules, arena: 'frozen' };
    while (!isOver(s)) advance(s);
    texts += s.log.flatMap(p => p.sections.flatMap(x => x.actions.map(a => a.text))).join(' ');
  }
  expect(texts).toMatch(/the (pine woods|frozen lake|ice ridges|ice caves|snowfield)/);
});
