import type { GameStats } from '../engine/stats';
import type { CastMember } from '../io/recording';

/** Sponsors: friends on one device who each back a tribute. Presentation only; never in the engine or files. */
export const MAX_SPONSORS = 12;
export const MAX_SPONSOR_NAME = 24;

export interface Sponsor { name: string; tributeId: string }
/** A row on the Choose your Sponsors screen. A null pick means that person sits this Games out. */
export interface SponsorRow { name: string; tributeId: string | null }
export interface RosterCheck {
  /** Rows that take part: a valid name and a pick. */
  sponsors: Sponsor[];
  /** Everything that blocks the Games from starting. */
  problems: string[];
  /** Per row: why it's invalid, or null. */
  rowProblems: (string | null)[];
}

/** Checks the rows on the Choose your Sponsors screen. Begin is allowed with no problems and at least one Sponsor. */
export function validateRoster(rows: SponsorRow[]): RosterCheck {
  const problems: string[] = [];
  const rowProblems: (string | null)[] = [];
  const sponsors: Sponsor[] = [];
  if (rows.length > MAX_SPONSORS) problems.push(`There can be at most ${MAX_SPONSORS} Sponsors.`);
  // Every named row counts, picked or sitting out, so the result never depends on row order.
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = row.name.trim().toLowerCase();
    if (key.length > 0) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const row of rows) {
    const name = row.name.trim();
    let problem: string | null = null;
    // Name checks apply to every named row (names are remembered for next time); a pick needs a name.
    if (name.length > MAX_SPONSOR_NAME) problem = `Names can be at most ${MAX_SPONSOR_NAME} characters.`;
    else if (name.length > 0 && (counts.get(name.toLowerCase()) ?? 0) > 1) problem = `Another row is already called ${name}.`;
    else if (row.tributeId !== null && name.length === 0) problem = 'This Sponsor needs a name.';
    rowProblems.push(problem);
    if (problem) problems.push(problem);
    else if (row.tributeId !== null) sponsors.push({ name, tributeId: row.tributeId });
  }
  return { sponsors, problems, rowProblems };
}

/** Tribute id → the names of everyone sponsoring it, in roster order. */
export function sponsorsByTribute(sponsors: Sponsor[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const s of sponsors) m.set(s.tributeId, [...(m.get(s.tributeId) ?? []), s.name]);
  return m;
}

/** "Sam", "Sam and Jo", "Sam, Jo and Ana". */
function names(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/** "Sam's pick", "Sam and Jo's pick". */
export function pickLabel(list: string[]): string {
  return `${names(list)}'s pick`;
}

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

export interface RevealLine { names: string[]; tributeId: string; won: boolean; text: string }

/** The Sponsors reveal: whoever picked the victor first, then every other pick by how far it got. */
export function revealLines(sponsors: Sponsor[], stats: GameStats, cast: Map<string, CastMember>): RevealLine[] {
  const byTribute = sponsorsByTribute(sponsors);
  const lines: RevealLine[] = [];
  for (const p of stats.placements) {
    const who = byTribute.get(p.id);
    if (!who) continue;
    const tribute = cast.get(p.id)?.name ?? '?';
    const won = p.id === stats.victorId;
    const fate = p.day === 1 && p.time === 'morning' ? 'died at the Cornucopia' : `died Day ${p.day}`;
    const text = won ? `${names(who)} picked ${tribute}, the victor!` : `${names(who)} picked ${tribute}: ${ordinal(p.place)}, ${fate}`;
    lines.push({ names: who, tributeId: p.id, won, text });
  }
  return lines;
}
