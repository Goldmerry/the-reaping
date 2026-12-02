import type { Rng } from './rng';
import type {
  AdvancedSettings, AllianceRate, ArenaId, Deadliness, GameRules, GameSettings, HazardFrequency, HazardId, Pace,
} from './types';
import { ARENA_IDS, ARENAS } from './arenas';

/** Chance per eligible phase that a random hazard strikes. `normal` must stay today's 0.12. */
export const HAZARD_CHANCE: Record<HazardFrequency, number> = { never: 0, rare: 0.06, normal: 0.12, often: 0.2, chaos: 0.35 };
/** Multiplies the weight of every lethal event. `normal` must stay 1. */
export const KILL_MULTIPLIER: Record<Deadliness, number> = { gentle: 0.6, normal: 1, brutal: 2.2, bloodbath: 3.2 };
/** Phases without a death before the arena shrinks. `normal` must stay 3. */
export const STALL_PHASES: Record<Deadliness, number> = { gentle: 5, normal: 3, brutal: 2, bloodbath: 2 };
/** Multiplies the weight of alliance-forming events. */
export const ALLIANCE_MULTIPLIER: Record<AllianceRate, number> = { rare: 0.4, normal: 1, common: 2 };

export const PACES: Record<Pace, { hazardFrequency: HazardFrequency; deadliness: Deadliness }> = {
  quick: { hazardFrequency: 'often', deadliness: 'brutal' },
  standard: { hazardFrequency: 'normal', deadliness: 'normal' },
  long: { hazardFrequency: 'rare', deadliness: 'gentle' },
};

const PACE_IDS = Object.keys(PACES) as Pace[];
const FREQUENCIES = Object.keys(HAZARD_CHANCE) as HazardFrequency[];
const DEADLINESS = Object.keys(KILL_MULTIPLIER) as Deadliness[];
const ALLIANCE_RATES = Object.keys(ALLIANCE_MULTIPLIER) as AllianceRate[];

function presetAdvanced(pace: Pace): AdvancedSettings {
  return { ...PACES[pace], alliances: 'normal', feast: true, shrink: true, disabledHazards: {} };
}

export function defaultSettings(): GameSettings {
  return { mode: 'simple', arena: 'wilds', pace: 'standard', advanced: presetAdvanced('standard') };
}

/** The values that actually play: Simple always plays its pace preset exactly. */
export function effectiveSettings(s: GameSettings): AdvancedSettings {
  if (s.mode === 'simple') return presetAdvanced(s.pace);
  return { ...s.advanced, disabledHazards: { ...s.advanced.disabledHazards } };
}

/** The pace whose preset matches what plays, or 'custom' when Advanced values differ from it. */
export function paceLabel(s: GameSettings): Pace | 'custom' {
  if (s.mode === 'simple') return s.pace;
  const p = PACES[s.pace];
  return p.hazardFrequency === s.advanced.hazardFrequency && p.deadliness === s.advanced.deadliness ? s.pace : 'custom';
}

/** Picks a pace and resets the values it controls. */
export function applyPace(s: GameSettings, pace: Pace): GameSettings {
  return { ...s, pace, advanced: { ...s.advanced, ...PACES[pace] } };
}

export function rulesFor(arena: ArenaId, eff: AdvancedSettings): GameRules {
  const off = new Set<HazardId>(eff.disabledHazards[arena] ?? []);
  return {
    arena,
    hazards: ARENAS[arena].hazards.filter(h => !off.has(h.id)).map(h => ({ ...h })),
    hazardChance: HAZARD_CHANCE[eff.hazardFrequency],
    killMultiplier: KILL_MULTIPLIER[eff.deadliness],
    allianceMultiplier: ALLIANCE_MULTIPLIER[eff.alliances],
    stallPhases: STALL_PHASES[eff.deadliness],
    feast: eff.feast,
    shrink: eff.shrink,
  };
}

/** Resolves settings into rules. Uses the RNG only to roll a Random arena. */
export function resolveRules(s: GameSettings, rng: Rng): GameRules {
  if (s.arena !== 'random') return rulesFor(s.arena, effectiveSettings(s));
  // A Random arena plays its full hazard pool: per-arena toggles aren't shown while Random is picked.
  return rulesFor(rng.pick(ARENA_IDS), { ...effectiveSettings(s), disabledHazards: {} });
}

/** Today's rules: The Wilds at Standard pace. Used for saves and recordings made before arenas. */
export function defaultRules(): GameRules {
  return rulesFor('wilds', effectiveSettings(defaultSettings()));
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/** Reads untrusted settings, replacing anything missing or invalid with the default. Never throws. */
export function coerceSettings(v: unknown): GameSettings {
  const d = defaultSettings();
  if (!isObj(v)) return d;
  const a = isObj(v.advanced) ? v.advanced : {};
  const disabledHazards: Partial<Record<ArenaId, HazardId[]>> = {};
  if (isObj(a.disabledHazards)) {
    for (const arena of ARENA_IDS) {
      const list = a.disabledHazards[arena];
      if (!Array.isArray(list)) continue;
      const pool = ARENAS[arena].hazards.map(h => h.id);
      disabledHazards[arena] = pool.filter(id => list.includes(id));
    }
  }
  return {
    mode: oneOf(v.mode, ['simple', 'advanced'] as const, d.mode),
    arena: oneOf<ArenaId | 'random'>(v.arena, [...ARENA_IDS, 'random'], d.arena),
    pace: oneOf(v.pace, PACE_IDS, d.pace),
    advanced: {
      hazardFrequency: oneOf(a.hazardFrequency, FREQUENCIES, d.advanced.hazardFrequency),
      deadliness: oneOf(a.deadliness, DEADLINESS, d.advanced.deadliness),
      alliances: oneOf(a.alliances, ALLIANCE_RATES, d.advanced.alliances),
      feast: bool(a.feast, d.advanced.feast),
      shrink: bool(a.shrink, d.advanced.shrink),
      disabledHazards,
    },
  };
}
