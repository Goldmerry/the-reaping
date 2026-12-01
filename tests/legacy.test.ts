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
