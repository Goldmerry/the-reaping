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
