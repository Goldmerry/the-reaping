import { test, expect } from 'vitest';
import { upgradePhase } from '../src/io/legacy';

const v1Phase = {
  day: 1, time: 'morning', mode: 'opening', hazard: null, title: 'The Cornucopia', intro: null, deaths: ['t1'],
  events: [
    { templateId: 'opening.kill-blade', text: 'Ava cuts down Bo.', participants: ['t0', 't1'], deaths: ['t1'] },
    { templateId: 'opening.flee-empty', text: 'Cy runs.', participants: ['t2'], deaths: [] },
  ],
};

test('upgradePhase converts events to one-action unit sections', () => {
  const p = upgradePhase(v1Phase);
  expect(p.sections).toHaveLength(2);
  expect(p.sections[0]).toEqual({
    kind: 'unit', sideA: ['t0', 't1'], sideB: [], zone: null,
    actions: [{ templateId: 'opening.kill-blade', text: 'Ava cuts down Bo.', participants: ['t0', 't1'], deaths: ['t1'], step: 'solo' }],
  });
  expect(p.deaths).toEqual(['t1']);
  expect('events' in p).toBe(false);
});

test('upgradePhase leaves v2 phases untouched', () => {
  const v2 = upgradePhase(v1Phase);
  expect(upgradePhase(v2)).toBe(v2);
});

test('old saved session converts and resumes', async () => {
  const fs = await import('node:fs');
  const { upgradeSession } = await import('../src/io/legacy');
  const { currentScreen, proceed } = await import('../src/session/session');
  const raw = JSON.parse(fs.readFileSync('tests/fixtures/v1-session.json', 'utf8'));
  const s = upgradeSession(raw)!;
  expect(s).not.toBeNull();
  expect(s.step).toBe(0);
  expect(s.cursor).toBe(raw.cursor);
  if (s.kind !== 'live') throw new Error('expected live');
  expect(s.game.log.every(p => Array.isArray(p.sections))).toBe(true);
  expect(currentScreen(s)).toBeTruthy();
  let next = proceed(s);
  for (let i = 0; i < 29; i++) next = proceed(next);
  expect(next.kind).toBe('live');
});

test('upgradeSession rejects junk', async () => {
  const { upgradeSession } = await import('../src/io/legacy');
  expect(upgradeSession(null)).toBeNull();
  expect(upgradeSession({ kind: 'live' })).toBeNull();
  expect(upgradeSession('nope')).toBeNull();
});

test('upgradeSetup fills settings for an old saved setup', async () => {
  const { upgradeSetup } = await import('../src/io/legacy');
  const { defaultSettings } = await import('../src/engine/settings');
  const { defaultSetup } = await import('../src/engine/setup');
  const { settings: _drop, ...old } = defaultSetup();
  old.tributes[0]![0]!.name = 'Ava';
  const s = upgradeSetup(old)!;
  expect(s.settings).toEqual(defaultSettings());
  expect(s.tributes[0]![0]!.name).toBe('Ava');
  expect(upgradeSetup({ ...old, settings: { arena: 'city' } })!.settings.arena).toBe('city');
  expect(upgradeSetup('junk')).toBeNull();
  expect(upgradeSetup({ districtCount: 99, perDistrict: 1, tributes: [] })).toBeNull();
});

test('resumes a v1 save identically', async () => {
  const { upgradeState } = await import('../src/io/legacy');
  const { advance, newGame } = await import('../src/engine/game');
  const { loadGolden } = await import('./goldenData');
  const golden = loadGolden()[0]!;
  const live = newGame(golden.setup, golden.seed);
  for (let i = 0; i < 5; i++) advance(live);
  const old = JSON.parse(JSON.stringify(live));
  delete old.rules; old.version = 1;
  const resumed = upgradeState(old);
  while (!resumed.over) advance(resumed);
  const strip = (log: typeof resumed.log) => log.map((p, i) => (i === 0 ? { ...p, intro: null } : p));
  expect(strip(resumed.log)).toEqual(strip(golden.log));
  expect(resumed.rules.arena).toBe('wilds');
});

test('upgradeSession keeps valid sponsors and drops unknown tributes', async () => {
  const { upgradeSession } = await import('../src/io/legacy');
  const { startLive } = await import('../src/session/session');
  const { defaultSetup } = await import('../src/engine/setup');
  const live = JSON.parse(JSON.stringify(startLive(defaultSetup(), 3)));
  live.sponsors = [{ name: 'Sam', tributeId: 't0' }, { name: 'Jo', tributeId: 't999' }, { bad: 1 }, { name: '', tributeId: 't1' }];
  const s = upgradeSession(live)!;
  expect(s.kind === 'live' && s.sponsors).toEqual([{ name: 'Sam', tributeId: 't0' }]);
  delete live.sponsors;
  const old = upgradeSession(live)!;
  expect(old.kind === 'live' && (old.sponsors ?? [])).toEqual([]);
});
