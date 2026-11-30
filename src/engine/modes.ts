import type { Rng } from './rng';
import type { GameState, PhaseMode, TimeOfDay } from './types';
import type { PhaseEnv } from './select';
import { HAZARDS, RANDOM_HAZARDS } from './catalog';

export const ARENA_CHANCE = 0.12;
export const STALL_PHASES = 3;
export const CONVERGENCE_DAY = 30;
export const CONVERGENCE_BOOST = 3;

const TIME_LABEL: Record<TimeOfDay, string> = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };
export const FEAST_INTRO =
  'The Gamemakers announce a feast at the Cornucopia: a table piled with supplies for any tribute bold enough to claim them.';

export type PhaseSetup = PhaseEnv & { title: string; intro: string | null };

export function choosePhaseEnv(state: GameState, rng: Rng): PhaseSetup {
  const living = state.tributes.filter(t => t.alive);
  const base = {
    time: state.time, alive: living.length, finalAlliance: false, encounterBoost: state.convergenceBoost,
    hazard: null, intro: null, title: `Day ${state.day} · ${TIME_LABEL[state.time]}`,
  };
  if (state.day === 1 && state.time === 'morning') {
    return { ...base, mode: 'opening', title: 'The Cornucopia' };
  }
  const firstAlliance = living[0]?.allianceId;
  if (living.length > 1 && firstAlliance && living.every(t => t.allianceId === firstAlliance)) {
    return { ...base, mode: 'normal', finalAlliance: true };
  }
  if ((state.phasesSinceDeath >= STALL_PHASES || state.day >= CONVERGENCE_DAY) && state.lastMode !== 'arena') {
    const h = HAZARDS.convergence;
    return { ...base, mode: 'arena', hazard: 'convergence', title: `Arena Event: ${h.name}`, intro: h.intro };
  }
  if (
    !state.feastHeld && state.time === 'morning' && state.day >= 2 &&
    living.length <= Math.ceil(state.totalTributes / 3) && living.length >= 3
  ) {
    return { ...base, mode: 'feast', title: 'The Feast', intro: FEAST_INTRO };
  }
  if (state.day >= 2 && state.lastMode !== 'arena' && rng.chance(ARENA_CHANCE)) {
    const hazard = rng.pick(RANDOM_HAZARDS);
    const h = HAZARDS[hazard];
    return { ...base, mode: 'arena', hazard, title: `Arena Event: ${h.name}`, intro: h.intro };
  }
  return { ...base, mode: 'normal' };
}

/** End-of-phase upkeep. Never kills: deaths only come from events. */
export function applyPassive(state: GameState, mode: PhaseMode, rng: Rng): void {
  if (mode === 'opening') return;
  for (const t of state.tributes) {
    if (!t.alive) continue;
    t.hunger += 1;
    t.thirst += 1;
    if (t.zone === 'river') t.thirst = 0;
    const take = (item: 'water' | 'food' | 'medicine') => {
      const i = t.inventory.indexOf(item);
      if (i < 0) return false;
      t.inventory.splice(i, 1);
      return true;
    };
    if (t.thirst >= 4 && take('water')) t.thirst = 0;
    if (t.hunger >= 6 && take('food')) t.hunger = 0;
    if (t.health === 'injured' && !t.inventory.includes('medicine') && rng.chance(0.1)) t.health = 'critical';
    if (t.health !== 'healthy' && t.inventory.includes('medicine') && rng.chance(0.5)) {
      take('medicine');
      t.health = 'healthy';
    }
  }
}
