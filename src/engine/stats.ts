import type { Alliance, GameState, TimeOfDay } from './types';

export interface Placement {
  id: string;
  place: number;
  kills: number;
  killerId: string | null;
  cause: string | null;
  day: number | null;
  time: TimeOfDay | null;
  daysSurvived: number;
}
export interface AllianceSummary { id: string; members: string[]; formedDay: number; formedTime: TimeOfDay; ended: Alliance['ended'] }
export interface GameStats { victorId: string; days: number; placements: Placement[]; alliances: AllianceSummary[] }

export function getStats(state: GameState): GameStats {
  if (!state.over || !state.victorId) throw new Error('The Games are not over yet');
  const days = state.log[state.log.length - 1]?.day ?? state.day;
  // Order of death within each phase follows the phase's death list.
  const deathOrder = new Map<string, number>();
  state.log.forEach((rec, pi) => rec.deaths.forEach((id, di) => deathOrder.set(id, pi * 10000 + di)));
  const victor = state.tributes.find(t => t.id === state.victorId)!;
  const dead = state.tributes
    .filter(t => !t.alive)
    .sort((a, b) => (deathOrder.get(b.id) ?? 0) - (deathOrder.get(a.id) ?? 0));
  const placements: Placement[] = [victor, ...dead].map((t, i) => ({
    id: t.id,
    place: i + 1,
    kills: t.kills.length,
    killerId: t.death?.killerId ?? null,
    cause: t.death?.cause ?? null,
    day: t.death?.day ?? null,
    time: t.death?.time ?? null,
    daysSurvived: t.death ? t.death.day - 1 : days,
  }));
  const alliances = state.alliances.map(a => ({
    id: a.id, members: [...a.everMembers], formedDay: a.formedDay, formedTime: a.formedTime, ended: a.ended,
  }));
  return { victorId: victor.id, days, placements, alliances };
}
