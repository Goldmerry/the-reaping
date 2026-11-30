import type { Gender, GameState, ImageRef, PhaseRecord } from '../engine/types';
import { getStats, type GameStats } from '../engine/stats';
import { ImportError, MESSAGES } from './errors';
import { APP_VERSION, FORMAT_VERSION, parseImage, readEnvelope } from './setupFile';

export interface CastMember { id: string; name: string; gender: Gender; district: number; image: ImageRef | null }

export interface Recording {
  type: 'hgs-recording';
  formatVersion: 1;
  appVersion: string;
  createdAt: string;
  cast: CastMember[];
  phases: PhaseRecord[];
  stats: GameStats;
}

export function castFromState(state: GameState): CastMember[] {
  return state.tributes.map(t => ({ id: t.id, name: t.name, gender: t.gender, district: t.district, image: t.image }));
}

export function makeRecording(state: GameState): Recording {
  if (!state.over) throw new Error('Recordings can only be made once the Games are over');
  return {
    type: 'hgs-recording',
    formatVersion: FORMAT_VERSION,
    appVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    cast: castFromState(state),
    phases: JSON.parse(JSON.stringify(state.log)) as PhaseRecord[],
    stats: getStats(state),
  };
}

export function serializeRecording(r: Recording): string {
  return JSON.stringify(r);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const TIMES = ['morning', 'afternoon', 'night'];
const MODES = ['opening', 'normal', 'arena', 'feast'];
const ENDS = ['split', 'quarrel', 'betrayal', 'death', 'final'];
const fail = (): never => { throw new Error('invalid'); };

function checkPhase(p: unknown, ids: Set<string>): void {
  if (!isObj(p) || !isNum(p.day) || !TIMES.includes(p.time as string) || !MODES.includes(p.mode as string) ||
    typeof p.title !== 'string' || !(p.intro === null || typeof p.intro === 'string') ||
    !Array.isArray(p.events) || !isStrArr(p.deaths)) fail();
  const phase = p as Record<string, unknown>;
  for (const id of phase.deaths as string[]) if (!ids.has(id)) fail();
  for (const e of phase.events as unknown[]) {
    if (!isObj(e) || typeof e.text !== 'string' || !isStrArr(e.participants) || !isStrArr(e.deaths)) fail();
    const ev = e as Record<string, unknown>;
    for (const id of [...(ev.participants as string[]), ...(ev.deaths as string[])]) if (!ids.has(id)) fail();
  }
}

function checkStats(stats: unknown, ids: Set<string>): void {
  if (!isObj(stats) || typeof stats.victorId !== 'string' || !ids.has(stats.victorId) || !isNum(stats.days) ||
    !Array.isArray(stats.placements) || !Array.isArray(stats.alliances)) fail();
  const st = stats as Record<string, unknown>;
  for (const p of st.placements as unknown[]) {
    if (!isObj(p) || typeof p.id !== 'string' || !ids.has(p.id) || !isNum(p.place) || !isNum(p.kills) || !isNum(p.daysSurvived) ||
      !(p.cause === null || typeof p.cause === 'string') ||
      !(p.killerId === null || (typeof p.killerId === 'string' && ids.has(p.killerId))) ||
      !(p.day === null || isNum(p.day)) || !(p.time === null || TIMES.includes(p.time as string))) fail();
  }
  for (const a of st.alliances as unknown[]) {
    if (!isObj(a) || !isStrArr(a.members) || !isNum(a.formedDay) || !TIMES.includes(a.formedTime as string)) fail();
    const al = a as Record<string, unknown>;
    for (const id of al.members as string[]) if (!ids.has(id)) fail();
    const end = al.ended;
    if (end !== null && (!isObj(end) || !isNum(end.day) || !TIMES.includes(end.time as string) || !ENDS.includes(end.reason as string))) fail();
  }
}

export function parseRecording(text: string): Recording {
  const data = readEnvelope(text, 'hgs-recording', MESSAGES.notRecording);
  try {
    const { cast, phases, stats } = data;
    if (!Array.isArray(cast) || cast.length < 2 || !Array.isArray(phases) || phases.length < 1 || !isObj(stats)) throw new Error();
    const ids = new Set<string>();
    const parsedCast: CastMember[] = cast.map(c => {
      if (!isObj(c) || typeof c.id !== 'string' || typeof c.name !== 'string' || typeof c.district !== 'number' ||
        !['male', 'female', 'nonbinary'].includes(c.gender as string)) throw new Error();
      ids.add(c.id);
      return { id: c.id, name: c.name, gender: c.gender as Gender, district: c.district, image: parseImage(c.image) };
    });
    for (const p of phases) checkPhase(p, ids);
    checkStats(stats, ids);
    return {
      type: 'hgs-recording',
      formatVersion: 1,
      appVersion: typeof data.appVersion === 'string' ? data.appVersion : 'unknown',
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
      cast: parsedCast,
      phases: phases as PhaseRecord[],
      stats: stats as unknown as GameStats,
    };
  } catch {
    throw new ImportError(MESSAGES.invalidRecording);
  }
}
