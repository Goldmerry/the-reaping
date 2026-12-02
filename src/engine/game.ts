import { createRng, rngFromState } from './rng';
import type { EventTemplate, GameState, PhaseRecord, Setup, TimeOfDay, Tribute } from './types';
import { pickFreshName, validateSetup } from './setup';
import { applyPassive, choosePhaseEnv, CONVERGENCE_BOOST } from './modes';
import { resolvePhase } from './phase';
import { HAZARDS } from './catalog';
import { ALL_TEMPLATES } from './events';
import { defaultSettings, resolveRules } from './settings';

const NEXT_TIME: Record<TimeOfDay, TimeOfDay> = { morning: 'afternoon', afternoon: 'night', night: 'morning' };

export function isOver(state: GameState): boolean {
  return state.over;
}

/** Resolves the next phase, appends it to the log and returns it. Mutates `state`. */
export function advance(state: GameState, templates: readonly EventTemplate[] = ALL_TEMPLATES): PhaseRecord {
  if (state.over) throw new Error('The Games are over');
  const rng = rngFromState(state.rng);
  const env = choosePhaseEnv(state, rng);
  const moveTo = env.mode === 'feast' ? 'cornucopia' : env.hazard ? HAZARDS[env.hazard].moveAllTo : null;
  if (moveTo) for (const t of state.tributes) if (t.alive) t.zone = moveTo;

  const record = resolvePhase(state, env, templates, rng);
  state.log.push(record);
  applyPassive(state, env.mode, rng);

  state.phasesSinceDeath = record.deaths.length > 0 ? 0 : state.phasesSinceDeath + 1;
  state.lastMode = env.mode;
  state.lastHazard = env.hazard;
  if (env.mode === 'feast') state.feastHeld = true;
  state.convergenceBoost = env.hazard === 'convergence' ? CONVERGENCE_BOOST : Math.max(0, state.convergenceBoost - 1);
  if (state.time === 'night') state.day += 1;
  state.time = NEXT_TIME[state.time];

  const living = state.tributes.filter(t => t.alive);
  if (living.length <= 1) {
    state.over = true;
    state.victorId = living[0]?.id ?? null;
  }
  state.rng = { ...rng.state };
  return record;
}

export function newGame(setup: Setup, seed: number): GameState {
  const problems = validateSetup(setup);
  if (problems.length > 0) throw new Error(problems.join(' '));
  const rng = createRng(seed);
  const taken = new Set(setup.tributes.flat().map(t => t.name.trim()).filter(n => n.length > 0));
  const tributes: Tribute[] = [];
  setup.tributes.forEach((row, d) => {
    for (const t of row) {
      let name = t.name.trim();
      if (name.length === 0) {
        name = pickFreshName(rng, taken);
        taken.add(name);
      }
      tributes.push({
        id: `t${tributes.length}`,
        name,
        gender: t.gender,
        district: d + 1,
        image: t.image ? { ...t.image } : null,
        alive: true,
        death: null,
        health: 'healthy',
        hunger: 0,
        thirst: 0,
        inventory: [],
        zone: 'cornucopia',
        allianceId: null,
        grudges: [],
        kills: [],
      });
    }
  });
  // After names: a Random arena is rolled last, so the default Games draws exactly as before.
  const rules = resolveRules(setup.settings ?? defaultSettings(), rng);
  return {
    version: 2,
    rng: { ...rng.state },
    rules,
    day: 1,
    time: 'morning',
    totalTributes: tributes.length,
    tributes,
    alliances: [],
    log: [],
    phasesSinceDeath: 0,
    lastMode: null,
    lastHazard: null,
    feastHeld: false,
    convergenceBoost: 0,
    nextAllianceSeq: 0,
    over: false,
    victorId: null,
  };
}
