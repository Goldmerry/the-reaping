import type { ActionRecord, GameState, PhaseRecord, SectionRecord, Setup } from '../engine/types';
import type { Recording } from './recording';
import type { Session } from '../session/session';
import type { Sponsor } from '../session/sponsors';
import { defaultRules } from '../engine/settings';
import { coerceSetup } from './setupFile';
import { ARENA_IDS } from '../engine/arenas';

interface V1Event { templateId: string; text: string; participants: string[]; deaths: string[] }

/**
 * Upgrades a phase saved before multi-action turns (flat `events`) to the sectioned shape.
 * Each old event becomes a one-action unit section with no zone. v2 phases are returned as-is.
 */
export function upgradePhase(p: unknown): PhaseRecord {
  const rec = p as Record<string, unknown>;
  if (Array.isArray(rec.sections)) return p as PhaseRecord;
  const { events, ...rest } = rec;
  const sections: SectionRecord[] = ((events as V1Event[] | undefined) ?? []).map(e => {
    const action: ActionRecord = { templateId: e.templateId, text: e.text, participants: [...e.participants], deaths: [...e.deaths], step: 'solo' };
    return { kind: 'unit', sideA: [...e.participants], sideB: [], zone: null, actions: [action] };
  });
  return { ...(rest as Omit<PhaseRecord, 'sections'>), sections };
}

/** Upgrades a saved game: converts every phase in its log, and gives games from before arenas today's rules. */
export function upgradeState(g: GameState): GameState {
  return { ...g, version: 2, rules: g.rules ?? defaultRules(), log: g.log.map(upgradePhase) };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Sponsors saved with a live session: keeps well-formed entries whose tribute is in the game. */
function keepSponsors(v: unknown, game: GameState): Sponsor[] {
  if (!Array.isArray(v)) return [];
  const ids = new Set(game.tributes.map(t => t.id));
  return v.filter((x): x is Sponsor => isObj(x) && typeof x.name === 'string' && x.name.trim().length > 0 &&
    typeof x.tributeId === 'string' && ids.has(x.tributeId)).map(x => ({ name: x.name.trim(), tributeId: x.tributeId }));
}

/** Upgrades a setup saved on the device by any earlier version (fills in settings). Null when unusable. */
export function upgradeSetup(raw: unknown): Setup | null {
  try {
    return coerceSetup(raw);
  } catch {
    return null;
  }
}

/**
 * Upgrades a saved session from any earlier version: converts old phase records and adds the
 * reveal step (0). Returns null when the value isn't a usable session.
 */
export function upgradeSession(raw: unknown): Session | null {
  if (!isObj(raw) || typeof raw.cursor !== 'number') return null;
  const step = typeof raw.step === 'number' ? raw.step : 0;
  const setup = upgradeSetup(raw.setup);
  if (raw.kind === 'live' && isObj(raw.game) && Array.isArray((raw.game as Record<string, unknown>).log) && setup) {
    const game = upgradeState(raw.game as unknown as GameState);
    const sponsors = keepSponsors(raw.sponsors, game);
    return { kind: 'live', setup, ...(sponsors.length > 0 ? { sponsors } : {}), game, cursor: raw.cursor, step };
  }
  if (raw.kind === 'replay' && isObj(raw.recording) && Array.isArray((raw.recording as Record<string, unknown>).phases)) {
    const rec = raw.recording as unknown as Recording;
    const arena = ARENA_IDS.includes(rec.arena) ? rec.arena : 'wilds';
    const recording: Recording = { ...rec, formatVersion: 3, arena, rules: rec.rules ?? defaultRules(), phases: rec.phases.map(upgradePhase) };
    return { kind: 'replay', recording, cursor: raw.cursor, step };
  }
  return null;
}
