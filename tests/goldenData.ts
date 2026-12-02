import { readFileSync } from 'node:fs';
import { advance, newGame } from '../src/engine/game';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import type { GameState, PhaseRecord, Setup } from '../src/engine/types';

/** Golden Games recorded with v1.0.0 (before arenas). See golden.test.ts. */
export const GOLDEN_FIXTURE = new URL('./fixtures/golden-wilds.json', import.meta.url);

export interface Golden { setup: Setup; seed: number; log: PhaseRecord[]; tributes: GameState['tributes'] }

export function goldenSetups(): { setup: Setup; seed: number }[] {
  return [
    { setup: randomizeSetup(resizeSetup(defaultSetup(), 12, 2), createRng(7)), seed: 12345 },
    { setup: resizeSetup(defaultSetup(), 3, 1), seed: 99 },
  ];
}

export function playToEnd(setup: Setup, seed: number): GameState {
  const s = newGame(setup, seed);
  while (!s.over) advance(s);
  return s;
}

export function loadGolden(): Golden[] {
  return (JSON.parse(readFileSync(GOLDEN_FIXTURE, 'utf8')) as { games: Golden[] }).games;
}
