import type { Rng } from './rng';
import type { EventTemplate, GameState, PhaseRecord } from './types';
import { unitsOf, type PhaseEnv } from './select';
import { playTurn } from './turn';

/**
 * Resolves one phase as a sequence of turns. Units act one at a time in random order; each turn
 * yields one or more sections. A unit pulled into someone else's encounter has used its turn.
 */
export function resolvePhase(
  state: GameState,
  env: PhaseEnv & { title?: string; intro?: string | null },
  templates: readonly EventTemplate[],
  rng: Rng,
): PhaseRecord {
  const phaseIndex = state.log.length;
  const record: PhaseRecord = {
    day: state.day, time: state.time, mode: env.mode, hazard: env.hazard,
    title: env.title ?? '', intro: env.intro ?? null, sections: [], deaths: [],
  };
  const isAlive = (id: string) => state.tributes.find(t => t.id === id)?.alive === true;
  const livingCount = () => state.tributes.filter(t => t.alive).length;
  const actors = new Set<string>();
  const units = rng.shuffle(unitsOf(state));

  for (const original of units) {
    if (livingCount() <= 1) break;
    const unit = original.filter(id => isAlive(id) && !actors.has(id));
    if (unit.length === 0) continue;
    const partners = units
      .filter(u => u !== original)
      .map(u => u.filter(id => isAlive(id) && !actors.has(id)))
      .filter(u => u.length > 0);
    const turn = playTurn(state, unit, partners, env, templates, rng, phaseIndex);
    turn.actors.forEach(id => actors.add(id));
    record.sections.push(...turn.sections);
    record.deaths.push(...turn.deaths);
  }
  return record;
}
