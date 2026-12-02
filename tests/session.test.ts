import { test, expect, describe } from 'vitest';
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
  s = proceed(skipPhase(s)); // afternoon generated (after revealing the whole opening)
  s = proceed(skipPhase(s)); // night generated
  if (s.kind !== 'live') throw new Error();
  expect(s.game.log).toHaveLength(3);
  const back = { ...s, cursor: 0 };
  const forward = proceed(skipPhase(back));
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

// ---------- Reveal steps ----------
import { stepsIn, revealed, skipPhase } from '../src/session/session';
import type { SectionRecord } from '../src/engine/types';
import type { Recording } from '../src/io/recording';

const act = (text: string, step: 'solo' | 'approach' | 'clash' | 'aftermath', participants: string[], deaths: string[] = []) =>
  ({ templateId: 'x', text, participants, deaths, step });
const unitSec = (id: string, n: number): SectionRecord =>
  ({ kind: 'unit', sideA: [id], sideB: [], zone: 'forest', actions: [...Array(n)].map((_, i) => act(`${id} ${i}`, 'solo', [id])) });
const fight: SectionRecord = {
  kind: 'encounter', sideA: ['t1'], sideB: ['t2'], zone: 'river',
  actions: [act('approach', 'approach', ['t1', 't2']), act('clash', 'clash', ['t1', 't2'], ['t2']), act('loot', 'aftermath', ['t1', 't2'])],
};
const handPhase: PhaseRecord = {
  day: 1, time: 'morning', mode: 'normal', hazard: null, title: '', intro: null,
  sections: [unitSec('t0', 2), fight, unitSec('t3', 1)], deaths: ['t2'],
};
function handReplay(): Session {
  const cast = ['t0', 't1', 't2', 't3'].map((id, i) => ({ id, name: `N${i}`, gender: 'female' as const, district: 1, image: null }));
  const recording = { type: 'hgs-recording', formatVersion: 3, appVersion: 'x', createdAt: '', arena: 'wilds', cast,
    phases: [handPhase, { ...handPhase, time: 'afternoon', sections: [unitSec('t0', 1)], deaths: [] }],
    stats: { victorId: 't0', days: 1, placements: [], alliances: [] } } as unknown as Recording;
  return { kind: 'replay', recording, cursor: 0, step: 0 };
}

test('stepsIn counts encounter actions individually', () => {
  expect(stepsIn(handPhase)).toBe(1 + 3 + 1);
  expect(stepsIn({ ...handPhase, sections: [] })).toBe(1);
});

test('revealed maps steps to sections and actions', () => {
  expect(revealed(handPhase, 0)).toEqual({ sections: 1, actionsInLast: 2 });
  expect(revealed(handPhase, 1)).toEqual({ sections: 2, actionsInLast: 1 });
  expect(revealed(handPhase, 3)).toEqual({ sections: 2, actionsInLast: 3 });
  expect(revealed(handPhase, 4)).toEqual({ sections: 3, actionsInLast: 1 });
});

test('proceed walks every step before leaving a phase', () => {
  let s = handReplay();
  const seen: string[] = [];
  for (let i = 0; i < 6; i++) { seen.push(`${s.cursor}:${s.step ?? 0}`); s = proceed(s); }
  expect(seen).toEqual(['0:0', '0:1', '0:2', '0:3', '0:4', '1:0']);
});

test('skipPhase reveals the whole phase', () => {
  const s = skipPhase(handReplay());
  expect(s.step).toBe(4);
  expect(skipPhase({ ...s, cursor: 1 }).step).toBe(0);
});

test('aliveAt hides deaths not yet revealed', () => {
  const s = handReplay();
  const screen = { kind: 'phase' as const, index: 0 };
  expect(aliveAt({ ...s, step: 1 }, screen).has('t2')).toBe(true); // approach shown, clash not yet
  expect(aliveAt({ ...s, step: 2 }, screen).has('t2')).toBe(false); // clash revealed
  expect(aliveAt({ ...s, cursor: 1, step: 0 }, { kind: 'phase', index: 1 }).has('t2')).toBe(false);
});

test('replay steps match live steps', () => {
  const live = playLive(9);
  if (live.kind !== 'live') throw new Error();
  const replay: Session = { kind: 'replay', recording: makeRecording(live.game), cursor: 0, step: 0 };
  const walk = (start: Session) => {
    const out: string[] = [];
    let s = start;
    for (let i = 0; i < 400 && currentScreen(s).kind !== 'stats'; i++) { out.push(`${s.cursor}:${s.step ?? 0}`); s = proceed(s); }
    return out;
  };
  expect(walk({ ...live, cursor: 0, step: 0 })).toEqual(walk(replay));
});

test('arenaOf reads live rules and the recording arena', async () => {
  const { arenaOf } = await import('../src/session/session');
  const { advance } = await import('../src/engine/game');
  const live = startLive({ ...setup(), settings: { ...setup().settings, arena: 'city' } }, 5);
  expect(arenaOf(live)).toBe('city');
  if (live.kind !== 'live') throw new Error('live');
  while (!live.game.over) advance(live.game);
  const replay: Session = { kind: 'replay', recording: makeRecording(live.game), cursor: 0 };
  expect(arenaOf(replay)).toBe('city');
});

// ---- Sponsors ----
describe('sponsors in sessions', () => {
  test('prepareGame then beginLive equals startLive', async () => {
    const { prepareGame, beginLive } = await import('../src/session/session');
    expect(beginLive(prepareGame(setup(), 7))).toEqual(startLive(setup(), 7));
  });
  test('prepareGame plays nothing', async () => {
    const { prepareGame } = await import('../src/session/session');
    expect(prepareGame(setup(), 7).game.log).toHaveLength(0);
  });
  test('beginLive keeps the sponsors', async () => {
    const { prepareGame, beginLive, sponsorsOf } = await import('../src/session/session');
    const s = beginLive(prepareGame(setup(), 7), [{ name: 'Sam', tributeId: 't0' }]);
    expect(sponsorsOf(s)).toEqual([{ name: 'Sam', tributeId: 't0' }]);
  });
  test('screensOf puts sponsors after victor', () => {
    const phases = [rec(1, 'morning', ['t1'])];
    expect(screensOf(phases, true, true).map(x => x.kind).slice(-3)).toEqual(['victor', 'sponsors', 'stats']);
    expect(screensOf(phases, true).map(x => x.kind).slice(-2)).toEqual(['victor', 'stats']);
  });
  test('sponsorsOf is empty for replays and old sessions', async () => {
    const { sponsorsOf } = await import('../src/session/session');
    const live = startLive(setup(), 2);
    expect(sponsorsOf(live)).toEqual([]);
    if (live.kind !== 'live') throw new Error('live');
    while (!live.game.over) { const { advance } = await import('../src/engine/game'); advance(live.game); }
    expect(sponsorsOf({ kind: 'replay', recording: makeRecording(live.game), cursor: 0 })).toEqual([]);
  });
  test('a sponsored live session lists the reveal screen; without sponsors it does not', async () => {
    const { prepareGame, beginLive, sessionScreens } = await import('../src/session/session');
    const { advance } = await import('../src/engine/game');
    const s = beginLive(prepareGame(setup(), 4), [{ name: 'Sam', tributeId: 't0' }]);
    if (s.kind !== 'live') throw new Error('live');
    while (!s.game.over) advance(s.game);
    expect(sessionScreens(s).map(x => x.kind)).toContain('sponsors');
    expect(sessionScreens({ ...s, sponsors: [] }).map(x => x.kind)).not.toContain('sponsors');
  });
  test('recordings never carry sponsors', async () => {
    const { prepareGame, beginLive } = await import('../src/session/session');
    const { advance } = await import('../src/engine/game');
    const s = beginLive(prepareGame(setup(), 4), [{ name: 'Zebedee-Sponsor', tributeId: 't0' }]);
    if (s.kind !== 'live') throw new Error('live');
    while (!s.game.over) advance(s.game);
    const rec = makeRecording(s.game);
    expect(Object.keys(rec)).not.toContain('sponsors');
    expect(JSON.stringify(rec)).not.toContain('Zebedee-Sponsor');
  });
});
