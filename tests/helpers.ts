import { newGame } from '../src/engine/game';
import { defaultSetup, resizeSetup } from '../src/engine/setup';
import type { GameState, Tribute } from '../src/engine/types';

/** A fresh game with n tributes (n Districts × 1), named T0…Tn-1. */
export function mkState(n: number, seed = 1): GameState {
  const s = resizeSetup(defaultSetup(), n, 1);
  s.tributes.forEach((row, i) => { row[0]!.name = `T${i}`; });
  return newGame(s, seed);
}

export function trib(state: GameState, id: string): Tribute {
  const t = state.tributes.find(x => x.id === id);
  if (!t) throw new Error(`no tribute ${id}`);
  return t;
}
