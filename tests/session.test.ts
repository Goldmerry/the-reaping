import { test, expect } from 'vitest';
import {
  screensOf, sessionScreens, proceed, skipToResults, aliveAt, fallenOn, castOf, startLive, currentScreen, type Session,
} from '../src/session/session';
import { makeRecording } from '../src/io/recording';
import { defaultSetup, randomizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import type { PhaseRecord } from '../src/engine/types';

const setup = () => randomizeSetup(defaultSetup(), createRng(3));
const rec = (day: number, time: PhaseRecord['time'], deaths: string[] = []): PhaseRecord => ({
  day, time, mode: 'normal', hazard: null, title: '', intro: null, sections: [], deaths,
});

function playLive(seed = 5): Session {
  let s = startLive(setup(), seed);
  let guard = 0;
  while (currentScreen(s).kind !== 'stats') {
    s = proceed(s);
    if (++guard > 1000) throw new Error('never reached stats');
  }
  return s;
}

test('screensOf inserts fallen after nights and ends with victor, stats', () => {
  const phases = [rec(1, 'morning'), rec(1, 'afternoon'), rec(1, 'night'), rec(2, 'morning')];
  expect(screensOf(phases, false)).toEqual([
    { kind: 'phase', index: 0 }, { kind: 'phase', index: 1 }, { kind: 'phase', index: 2 }, { kind: 'fallen', day: 1 },
    { kind: 'phase', index: 3 },
  ]);
  expect(screensOf(phases, true).slice(-3)).toEqual([{ kind: 'fallen', day: 2 }, { kind: 'victor' }, { kind: 'stats' }]);
  expect(screensOf(phases.slice(0, 3), true).slice(-3)).toEqual([{ kind: 'fallen', day: 1 }, { kind: 'victor' }, { kind: 'stats' }]);
});

test('startLive resolves the opening phase', () => {
  const s = startLive(setup(), 1);
  expect(s.kind).toBe('live');
  expect(currentScreen(s)).toEqual({ kind: 'phase', index: 0 });
  if (s.kind === 'live') expect(s.game.log).toHaveLength(1);
});

test('live proceed advances the game only at the end', () => {
  let s = startLive(setup(), 2);
  if (s.kind !== 'live') throw new Error();
  s = proceed(s); // afternoon generated
  s = proceed(s); // night generated
  if (s.kind !== 'live') throw new Error();
  expect(s.game.log).toHaveLength(3);
  const back = { ...s, cursor: 0 };
  const forward = proceed(back);
  if (forward.kind !== 'live') throw new Error();
  expect(forward.game.log).toHaveLength(3);
  expect(forward.cursor).toBe(1);
});

test('proceed never passes stats', () => {
  const s = playLive();
  expect(proceed(s).cursor).toBe(s.cursor);
});

test('replay of a recording yields the same screens and event text as the live session it came from', () => {
  const live = playLive(8);
  if (live.kind !== 'live') throw new Error();
  const replay: Session = { kind: 'replay', recording: makeRecording(live.game), cursor: 0 };
  expect(sessionScreens(replay)).toEqual(sessionScreens(live));
  const texts = (phases: PhaseRecord[]) => phases.flatMap(p => p.sections.flatMap(s => s.actions).map(e => e.text));
  if (replay.kind === 'replay') expect(texts(replay.recording.phases)).toEqual(texts(live.game.log));
  expect(castOf(replay)).toEqual(castOf(live));
});

test('skipToResults jumps a replay to the victor screen', () => {
  const live = playLive(4);
  if (live.kind !== 'live') throw new Error();
  const replay: Session = { kind: 'replay', recording: makeRecording(live.game), cursor: 0 };
  const skipped = skipToResults(replay);
  expect(currentScreen(skipped)).toEqual({ kind: 'victor' });
});

test('aliveAt excludes only deaths up to that screen', () => {
  const live = playLive(6);
  if (live.kind !== 'live') throw new Error();
  const total = live.game.totalTributes;
  const first = aliveAt(live, { kind: 'phase', index: 0 });
  expect(first.size).toBe(total - live.game.log[0]!.deaths.length);
  expect(aliveAt(live, { kind: 'victor' })).toEqual(new Set([live.game.victorId]));
  const day1 = fallenOn(live.game.log, 1);
  expect(aliveAt(live, { kind: 'fallen', day: 1 }).size).toBe(total - day1.length);
});

test('fallenOn lists deaths in order for that day', () => {
  const phases = [rec(1, 'morning', ['t1', 't2']), rec(1, 'night', ['t3']), rec(2, 'morning', ['t4'])];
  expect(fallenOn(phases, 1)).toEqual(['t1', 't2', 't3']);
  expect(fallenOn(phases, 2)).toEqual(['t4']);
});

test('live session survives JSON round-trip and continues identically', () => {
  let a = startLive(setup(), 12);
  for (let i = 0; i < 6; i++) a = proceed(a);
  let b = JSON.parse(JSON.stringify(a)) as Session;
  for (let i = 0; i < 10; i++) { a = proceed(a); b = proceed(b); }
  expect(JSON.parse(JSON.stringify(b))).toEqual(JSON.parse(JSON.stringify(a)));
});

test('a live session keeps its own copy of the setup', () => {
  const su = setup();
  const s = startLive(su, 3);
  su.tributes[0]![0]!.name = 'Edited Later';
  if (s.kind !== 'live') throw new Error();
  expect(s.setup.tributes[0]![0]!.name).not.toBe('Edited Later');
});
