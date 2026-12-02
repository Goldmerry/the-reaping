import type { ArenaId, GameState, PhaseRecord, Setup } from '../engine/types';
import { advance, newGame } from '../engine/game';
import { castFromState, type CastMember, type Recording } from '../io/recording';
import type { Sponsor } from './sponsors';

export type Screen =
  | { kind: 'phase'; index: number }
  | { kind: 'fallen'; day: number }
  | { kind: 'victor' }
  /** The Sponsors reveal (live sessions with Sponsors only). */
  | { kind: 'sponsors' }
  | { kind: 'stats' };

/** `step`: reveal step within the current phase screen (missing = 0; always 0 on other screens). */
export type Session =
  | { kind: 'live'; setup: Setup; game: GameState; cursor: number; step?: number; sponsors?: Sponsor[] }
  | { kind: 'replay'; recording: Recording; cursor: number; step?: number };

/** Reveal steps in a phase: one per unit section, one per action in an encounter (at least 1). */
export function stepsIn(rec: PhaseRecord): number {
  const n = rec.sections.reduce((sum, sec) => sum + (sec.kind === 'encounter' ? sec.actions.length : 1), 0);
  return Math.max(1, n);
}

/** What's visible at `step`: how many sections, and how many actions of the last one. */
export function revealed(rec: PhaseRecord, step: number): { sections: number; actionsInLast: number } {
  let remaining = step + 1;
  for (let i = 0; i < rec.sections.length; i++) {
    const sec = rec.sections[i]!;
    const cost = sec.kind === 'encounter' ? sec.actions.length : 1;
    if (remaining <= cost) return { sections: i + 1, actionsInLast: sec.kind === 'encounter' ? remaining : sec.actions.length };
    remaining -= cost;
  }
  const last = rec.sections[rec.sections.length - 1];
  return { sections: rec.sections.length, actionsInLast: last ? last.actions.length : 0 };
}

const stepOf = (s: Session) => s.step ?? 0;

export function screensOf(phases: PhaseRecord[], over: boolean, sponsors = false): Screen[] {
  const screens: Screen[] = [];
  phases.forEach((p, index) => {
    screens.push({ kind: 'phase', index });
    if (p.time === 'night') screens.push({ kind: 'fallen', day: p.day });
  });
  if (over) {
    const last = phases[phases.length - 1];
    if (last && last.time !== 'night') screens.push({ kind: 'fallen', day: last.day });
    screens.push({ kind: 'victor' });
    if (sponsors) screens.push({ kind: 'sponsors' });
    screens.push({ kind: 'stats' });
  }
  return screens;
}

/** The arena a session plays in: from the live game's rules or the recording. */
export function arenaOf(s: Session): ArenaId {
  return s.kind === 'live' ? s.game.rules.arena : s.recording.arena;
}

export const phasesOf = (s: Session): PhaseRecord[] => (s.kind === 'live' ? s.game.log : s.recording.phases);

export function sessionScreens(s: Session): Screen[] {
  return s.kind === 'live' ? screensOf(s.game.log, s.game.over, sponsorsOf(s).length > 0) : screensOf(s.recording.phases, true);
}

export function currentScreen(s: Session): Screen {
  const screens = sessionScreens(s);
  return screens[Math.min(s.cursor, screens.length - 1)] as Screen;
}

/** Everyone sponsoring a tribute in this session (none for replays). */
export function sponsorsOf(s: Session): Sponsor[] {
  return s.kind === 'live' ? s.sponsors ?? [] : [];
}

/** Builds the Games (resolving random names) without playing a phase: the first half of startLive. */
export function prepareGame(setup: Setup, seed: number): { setup: Setup; game: GameState } {
  const own = structuredClone(setup);
  return { setup: own, game: newGame(own, seed) };
}

/** Plays the opening phase of a prepared game and returns the live session. */
export function beginLive(p: { setup: Setup; game: GameState }, sponsors?: Sponsor[]): Session {
  advance(p.game);
  const s: Session = { kind: 'live', setup: p.setup, game: p.game, cursor: 0, step: 0 };
  return sponsors && sponsors.length > 0 ? { ...s, sponsors: sponsors.map(x => ({ ...x })) } : s;
}

/** Starts a new live session and resolves the opening phase. */
export function startLive(setup: Setup, seed: number): Session {
  return beginLive(prepareGame(setup, seed));
}

export function canProceed(s: Session): boolean {
  return currentScreen(s).kind !== 'stats';
}

/** Moves to the next screen, simulating the next phase first when a live session is at its end. */
export function proceed(s: Session): Session {
  const screen = currentScreen(s);
  if (screen.kind === 'phase') {
    const rec = phasesOf(s)[screen.index]!;
    if (stepOf(s) < stepsIn(rec) - 1) return { ...s, step: stepOf(s) + 1 };
  }
  const screens = sessionScreens(s);
  if (s.cursor < screens.length - 1) return { ...s, cursor: s.cursor + 1, step: 0 };
  if (s.kind === 'live' && !s.game.over) {
    advance(s.game);
    return { ...s, cursor: s.cursor + 1, step: 0 };
  }
  return s;
}

/** Reveals the rest of the current phase at once (no-op on other screens). */
export function skipPhase(s: Session): Session {
  const screen = currentScreen(s);
  if (screen.kind !== 'phase') return { ...s, step: 0 };
  return { ...s, step: stepsIn(phasesOf(s)[screen.index]!) - 1 };
}

export function skipToResults(s: Session): Session {
  if (s.kind !== 'replay') return s;
  const idx = sessionScreens(s).findIndex(x => x.kind === 'victor');
  return idx < 0 ? s : { ...s, cursor: idx, step: 0 };
}

export function castOf(s: Session): CastMember[] {
  return s.kind === 'live' ? castFromState(s.game) : s.recording.cast;
}

/** How many phases have been revealed once `screen` is showing. */
function phasesShown(phases: PhaseRecord[], screen: Screen): number {
  if (screen.kind === 'phase') return screen.index + 1;
  if (screen.kind === 'fallen') return phases.filter(p => p.day <= screen.day).length;
  return phases.length;
}

/** Deaths revealed in a phase by `step`. */
function revealedDeaths(rec: PhaseRecord, step: number): string[] {
  const { sections, actionsInLast } = revealed(rec, step);
  return rec.sections.slice(0, sections).flatMap((sec, i) =>
    (i === sections - 1 ? sec.actions.slice(0, actionsInLast) : sec.actions).flatMap(a => a.deaths));
}

/**
 * Tributes still alive as of `screen`: never reveals later deaths. On a phase screen, only deaths in
 * actions revealed so far count (`step` defaults to the session's step when it's the current screen,
 * otherwise the whole phase).
 */
export function aliveAt(s: Session, screen: Screen, step?: number): Set<string> {
  const phases = phasesOf(s);
  let dead: Set<string>;
  if (screen.kind === 'phase') {
    const cur = currentScreen(s);
    const isCurrent = cur.kind === 'phase' && cur.index === screen.index;
    const rec = phases[screen.index]!;
    const at = step ?? (isCurrent ? stepOf(s) : stepsIn(rec) - 1);
    dead = new Set([...phases.slice(0, screen.index).flatMap(p => p.deaths), ...revealedDeaths(rec, at)]);
  } else {
    dead = new Set(phases.slice(0, phasesShown(phases, screen)).flatMap(p => p.deaths));
  }
  return new Set(castOf(s).map(c => c.id).filter(id => !dead.has(id)));
}

export function fallenOn(phases: PhaseRecord[], day: number): string[] {
  return phases.filter(p => p.day === day).flatMap(p => p.deaths);
}
