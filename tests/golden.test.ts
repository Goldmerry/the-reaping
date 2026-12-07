import { test, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { GOLDEN_FIXTURE, goldenSetups, loadGolden, playToEnd } from './goldenData';
import { serializeSetup } from '../src/io/setupFile';
import { encodeSetupCode } from '../src/io/textCode';
import type { PhaseRecord } from '../src/engine/types';

/**
 * Golden Games, last recorded after the once-per-turn activity rule (v1.0.0 originally). The default settings must keep replaying them
 * exactly; only the opening phase's intro may differ (arenas announce themselves).
 * Regenerate (only deliberately!) with MAKE_GOLDEN=1 npx vitest run tests/golden.test.ts
 */
const withoutOpeningIntro = (log: PhaseRecord[]) => log.map((p, i) => (i === 0 ? { ...p, intro: null } : p));

test.runIf(process.env.MAKE_GOLDEN)('make golden fixtures', async () => {
  const games = goldenSetups().map(({ setup, seed }) => {
    const s = playToEnd(setup, seed);
    return { setup, seed, log: s.log, tributes: s.tributes };
  });
  writeFileSync(GOLDEN_FIXTURE, JSON.stringify({ games }));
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
