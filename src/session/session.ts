import type { GameState, PhaseRecord, Setup } from '../engine/types';
import { advance, newGame } from '../engine/game';
import { castFromState, type CastMember, type Recording } from '../io/recording';

export type Screen =
  | { kind: 'phase'; index: number }
  | { kind: 'fallen'; day: number }
  | { kind: 'victor' }
  | { kind: 'stats' };

export type Session =
  | { kind: 'live'; setup: Setup; game: GameState; cursor: number }
  | { kind: 'replay'; recording: Recording; cursor: number };

export function screensOf(phases: PhaseRecord[], over: boolean): Screen[] {
  const screens: Screen[] = [];
  phases.forEach((p, index) => {
    screens.push({ kind: 'phase', index });
    if (p.time === 'night') screens.push({ kind: 'fallen', day: p.day });
  });
  if (over) {
    const last = phases[phases.length - 1];
    if (last && last.time !== 'night') screens.push({ kind: 'fallen', day: last.day });
    screens.push({ kind: 'victor' }, { kind: 'stats' });
  }
  return screens;
}

export const phasesOf = (s: Session): PhaseRecord[] => (s.kind === 'live' ? s.game.log : s.recording.phases);

export function sessionScreens(s: Session): Screen[] {
  return s.kind === 'live' ? screensOf(s.game.log, s.game.over) : screensOf(s.recording.phases, true);
}

export function currentScreen(s: Session): Screen {
  const screens = sessionScreens(s);
  return screens[Math.min(s.cursor, screens.length - 1)] as Screen;
}

/** Starts a new live session and resolves the opening phase. */
export function startLive(setup: Setup, seed: number): Session {
  const own = structuredClone(setup);
  const game = newGame(own, seed);
  advance(game);
  return { kind: 'live', setup: own, game, cursor: 0 };
}

export function canProceed(s: Session): boolean {
  return currentScreen(s).kind !== 'stats';
}

/** Moves to the next screen, simulating the next phase first when a live session is at its end. */
export function proceed(s: Session): Session {
  const screens = sessionScreens(s);
  if (s.cursor < screens.length - 1) return { ...s, cursor: s.cursor + 1 };
  if (s.kind === 'live' && !s.game.over) {
    advance(s.game);
    return { ...s, cursor: s.cursor + 1 };
  }
  return s;
}

export function skipToResults(s: Session): Session {
  if (s.kind !== 'replay') return s;
  const idx = sessionScreens(s).findIndex(x => x.kind === 'victor');
  return idx < 0 ? s : { ...s, cursor: idx };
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

/** Tributes still alive as of `screen` — never reveals later deaths. */
export function aliveAt(s: Session, screen: Screen): Set<string> {
  const phases = phasesOf(s);
  const dead = new Set(phases.slice(0, phasesShown(phases, screen)).flatMap(p => p.deaths));
  return new Set(castOf(s).map(c => c.id).filter(id => !dead.has(id)));
}

export function fallenOn(phases: PhaseRecord[], day: number): string[] {
  return phases.filter(p => p.day === day).flatMap(p => p.deaths);
}
