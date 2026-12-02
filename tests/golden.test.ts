import { test, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { advance, newGame } from '../src/engine/game';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import { serializeSetup } from '../src/io/setupFile';
import { encodeSetupCode } from '../src/io/textCode';
import type { GameState, PhaseRecord, Setup } from '../src/engine/types';

/**
 * Golden Games recorded with v1.0.0 (before arenas). The default settings must keep replaying them
 * exactly; only the opening phase's intro may differ (arenas announce themselves).
 * Regenerate (only deliberately!) with MAKE_GOLDEN=1 npx vitest run tests/golden.test.ts
 */
const FIXTURE = new URL('./fixtures/golden-wilds.json', import.meta.url);

interface Golden { setup: Setup; seed: number; log: PhaseRecord[]; tributes: GameState['tributes'] }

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
  return (JSON.parse(readFileSync(FIXTURE, 'utf8')) as { games: Golden[] }).games;
}

const withoutOpeningIntro = (log: PhaseRecord[]) => log.map((p, i) => (i === 0 ? { ...p, intro: null } : p));

test.runIf(process.env.MAKE_GOLDEN)('make golden fixtures', async () => {
  const games = goldenSetups().map(({ setup, seed }) => {
    const s = playToEnd(setup, seed);
    return { setup, seed, log: s.log, tributes: s.tributes };
  });
  writeFileSync(FIXTURE, JSON.stringify({ games }));
  const first = goldenSetups()[0]!.setup;
  writeFileSync(new URL('./fixtures/v1-setup.json', import.meta.url), serializeSetup(first));
  writeFileSync(new URL('./fixtures/v1-code.txt', import.meta.url), await encodeSetupCode(first));
});

test('default settings replay the golden games', () => {
  for (const g of loadGolden()) {
    const s = playToEnd(g.setup, g.seed);
    expect(withoutOpeningIntro(s.log)).toEqual(withoutOpeningIntro(g.log));
    expect(s.tributes).toEqual(g.tributes);
  }
});
