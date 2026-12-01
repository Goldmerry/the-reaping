import type { ActionRecord, GameState, PhaseRecord, SectionRecord } from '../engine/types';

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

/** Upgrades every phase in a saved game's log. */
export function upgradeState(g: GameState): GameState {
  return { ...g, log: g.log.map(upgradePhase) };
}
