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
const isStrArr = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string');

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
    for (const p of phases) {
      if (!isObj(p) || typeof p.day !== 'number' || typeof p.title !== 'string' || !Array.isArray(p.events) || !isStrArr(p.deaths)) throw new Error();
      for (const e of p.events) {
        if (!isObj(e) || typeof e.text !== 'string' || !isStrArr(e.participants) || !isStrArr(e.deaths)) throw new Error();
        for (const id of e.participants as string[]) if (!ids.has(id)) throw new Error();
      }
    }
    if (typeof stats.victorId !== 'string' || !ids.has(stats.victorId) || !Array.isArray(stats.placements)) throw new Error();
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
