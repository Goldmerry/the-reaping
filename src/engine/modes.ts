import type { Rng } from './rng';
import type { GameState, HazardId, PhaseMode, TimeOfDay } from './types';
import type { PhaseEnv } from './select';
import { ARENAS, hazardIntro, hazardName } from './arenas';

export const CONVERGENCE_DAY = 30;
export const CONVERGENCE_BOOST = 3;

const TIME_LABEL: Record<TimeOfDay, string> = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };

export type PhaseSetup = PhaseEnv & { title: string; intro: string | null };

export function choosePhaseEnv(state: GameState, rng: Rng): PhaseSetup {
  const { rules } = state;
  const arena = ARENAS[rules.arena];
  const living = state.tributes.filter(t => t.alive);
  const base = {
    time: state.time, alive: living.length, finalAlliance: false, encounterBoost: state.convergenceBoost,
    hazard: null, intro: null, title: `Day ${state.day} · ${TIME_LABEL[state.time]}`,
  };
  const arenaEvent = (hazard: HazardId): PhaseSetup =>
    ({ ...base, mode: 'arena', hazard, title: `Arena Event: ${hazardName(rules.arena, hazard)}`, intro: hazardIntro(rules.arena, hazard) });
  if (state.day === 1 && state.time === 'morning') {
    return { ...base, mode: 'opening', title: 'The Cornucopia', intro: arena.openingIntro };
  }
  const firstAlliance = living[0]?.allianceId;
  if (living.length > 1 && firstAlliance && living.every(t => t.allianceId === firstAlliance)) {
    return { ...base, mode: 'normal', finalAlliance: true };
  }
  const stalled = rules.shrink && state.phasesSinceDeath >= rules.stallPhases;
  if ((stalled || state.day >= CONVERGENCE_DAY) && state.lastMode !== 'arena') return arenaEvent('convergence');
  if (
    rules.feast && !state.feastHeld && state.time === 'morning' && state.day >= 2 &&
    living.length <= Math.ceil(state.totalTributes / 3) && living.length >= 3
  ) {
    return { ...base, mode: 'feast', title: 'The Feast', intro: arena.feastIntro };
  }
  const pool = rules.hazards;
  if (state.day >= 2 && state.lastMode !== 'arena' && pool.length > 0 && rules.hazardChance > 0 && rng.chance(rules.hazardChance)) {
    // An even pool uses pick() so The Wilds draws exactly as v1.0.0 did.
    const even = pool.every(h => h.weight === pool[0]!.weight);
    const hazard = even ? rng.pick(pool).id : rng.weighted(pool, h => h.weight).id;
    return arenaEvent(hazard);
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
