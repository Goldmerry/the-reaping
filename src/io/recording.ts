import type { ArenaId, Gender, GameRules, GameState, HazardId, ImageRef, PhaseRecord } from '../engine/types';
import { ARENA_IDS } from '../engine/arenas';
import { HAZARDS } from '../engine/catalog';
import { defaultRules } from '../engine/settings';
import { getStats, type GameStats } from '../engine/stats';
import { ImportError, MESSAGES } from './errors';
import { APP_VERSION, parseImage, readEnvelope } from './setupFile';
import { upgradePhase } from './legacy';

/**
 * v3: adds the arena and rules. v2 (sections) and v1 (flat events) are still accepted; they load as The Wilds.
 */
export const RECORDING_FORMAT = 3;

export interface CastMember { id: string; name: string; gender: Gender; district: number; image: ImageRef | null }

export interface Recording {
  type: 'hgs-recording';
  formatVersion: 3;
  appVersion: string;
  createdAt: string;
  arena: ArenaId;
  rules: GameRules;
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
    formatVersion: RECORDING_FORMAT,
    appVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    arena: state.rules.arena,
    rules: JSON.parse(JSON.stringify(state.rules)) as GameRules,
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
const ZONE_IDS = ['cornucopia', 'forest', 'river', 'hills', 'caves', 'meadow'];
const STEPS = ['solo', 'approach', 'clash', 'aftermath'];
const HAZARD_IDS = Object.keys(HAZARDS);
const fail = (): never => { throw new Error('invalid'); };

function checkPhase(p: unknown, ids: Set<string>, version: number): void {
  if (!isObj(p) || !isNum(p.day) || !TIMES.includes(p.time as string) || !MODES.includes(p.mode as string) ||
    typeof p.title !== 'string' || !(p.intro === null || typeof p.intro === 'string') ||
    !(p.hazard === null || p.hazard === undefined || HAZARD_IDS.includes(p.hazard as string)) ||
    !isStrArr(p.deaths)) fail();
  const phase = p as Record<string, unknown>;
  for (const id of phase.deaths as string[]) if (!ids.has(id)) fail();
  const known = (arr: unknown) => isStrArr(arr) && arr.every(id => ids.has(id));
  const checkAction = (e: unknown, v1: boolean) => {
    if (!isObj(e) || typeof e.text !== 'string' || typeof e.templateId !== 'string' || !known(e.participants) || !known(e.deaths)) fail();
    if (!v1 && !STEPS.includes((e as Record<string, unknown>).step as string)) fail();
  };
  if (version === 1) {
    if (!Array.isArray(phase.events)) fail();
    for (const e of phase.events as unknown[]) checkAction(e, true);
    return;
  }
  if (!Array.isArray(phase.sections)) fail();
  for (const sec of phase.sections as unknown[]) {
    if (!isObj(sec) || !['unit', 'encounter'].includes(sec.kind as string) || !known(sec.sideA) || !known(sec.sideB) ||
      !(sec.zone === null || ZONE_IDS.includes(sec.zone as string)) || !Array.isArray(sec.actions) || sec.actions.length < 1) fail();
    const section = sec as Record<string, unknown>;
    for (const a of section.actions as unknown[]) checkAction(a, false);
    const clashes = (section.actions as { step: string }[]).filter(a => a.step === 'clash').length;
    if (section.kind === 'encounter' && clashes !== 1) fail();
    if (section.kind === 'unit' && clashes !== 0) fail();
  }
}

function checkRules(v: unknown): GameRules {
  if (!isObj(v) || !ARENA_IDS.includes(v.arena as ArenaId) || !Array.isArray(v.hazards) ||
    !isNum(v.hazardChance) || !isNum(v.killMultiplier) || !isNum(v.allianceMultiplier) || !isNum(v.stallPhases) ||
    typeof v.feast !== 'boolean' || typeof v.shrink !== 'boolean') fail();
  const rules = v as Record<string, unknown>;
  for (const h of rules.hazards as unknown[]) if (!isObj(h) || !HAZARD_IDS.includes(h.id as HazardId) || !isNum(h.weight)) fail();
  return rules as unknown as GameRules;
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
  const data = readEnvelope(text, 'hgs-recording', MESSAGES.notRecording, RECORDING_FORMAT);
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
    for (const p of phases) checkPhase(p, ids, data.formatVersion as number);
    const old = (data.formatVersion as number) < 3;
    const rules = old ? defaultRules() : checkRules(data.rules);
    if (!old && data.arena !== rules.arena) fail();
    checkStats(stats, ids);
    return {
      type: 'hgs-recording',
      formatVersion: RECORDING_FORMAT,
      appVersion: typeof data.appVersion === 'string' ? data.appVersion : 'unknown',
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
      arena: rules.arena,
      rules,
      cast: parsedCast,
      // v1 phases are always rebuilt from their validated events; any `sections` they carry is ignored.
      phases: phases.map(p => upgradePhase(data.formatVersion === 1 ? { ...(p as object), sections: undefined } : p)),
      stats: stats as unknown as GameStats,
    };
  } catch {
    throw new ImportError(MESSAGES.invalidRecording);
  }
}
