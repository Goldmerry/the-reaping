import { test, expect, describe } from 'vitest';
import { ALL_TEMPLATES } from '../src/engine/events';
import { ARENAS } from '../src/engine/arenas';
import { applyPace, defaultSettings } from '../src/engine/settings';
import type { ArenaId, GameSettings, Pace } from '../src/engine/types';
import { fired, lint, playChecked } from './soakHelpers';

/**
 * Soak for one arena. Each arena has its own test file (soak-<arena>.test.ts) so they run in
 * parallel. At every pace: invariants and prose/terrain lint hold, pacing stays in its band, and
 * every arena-only and new-hazard template fires. (The big default soak is soak.test.ts.)
 */
const PACES: Pace[] = ['quick', 'standard', 'long'];
const GAMES_24 = 150;
const GAMES_SMALL = 50;

/** Median final day bands for 24 tributes (spec §5: Quick ~5, Standard 6–9 as today, Long ~11–13). */
const MEDIAN_BANDS: Record<Pace, [number, number]> = { quick: [4, 6], standard: [6, 9], long: [10, 14] };
/** Average share of the cast that dies in the opening. Standard keeps today's 20–35%. */
const OPENING_BANDS: Record<Pace, [number, number]> = { quick: [0.1, 0.5], standard: [0.2, 0.35], long: [0.1, 0.5] };
const NEW_HAZARDS = new Set(['blizzard', 'avalanche', 'eruption', 'tsunami', 'collapse', 'surge']);

const settingsFor = (arena: ArenaId, pace: Pace): GameSettings => ({ ...defaultSettings(), arena, pace });
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

export function soakArena(arena: ArenaId): void {
  const summary: string[] = [];

  describe(ARENAS[arena].name, () => {
    for (const pace of PACES) {
      test(`${pace} pace`, () => {
        const settings = settingsFor(arena, pace);
        const finalDays: number[] = [];
        const opening: number[] = [];
        for (let seed = 1; seed <= GAMES_24; seed++) {
          const s = playChecked(12, 2, seed, settings);
          expect(s.rules.arena).toBe(arena);
          finalDays.push(s.log[s.log.length - 1]!.day);
          opening.push(s.log[0]!.deaths.length / 24);
        }
        for (let seed = 1; seed <= GAMES_SMALL; seed++) {
          playChecked(1, 2, seed, settings);
          playChecked(3, 1, seed, settings);
        }
        const m = median(finalDays);
        const mean = finalDays.reduce((a, b) => a + b, 0) / finalDays.length;
        const o = opening.reduce((a, b) => a + b, 0) / opening.length;
        summary.push(`${arena}/${pace}: median day ${m} (mean ${mean.toFixed(2)}), opening deaths ${(o * 100).toFixed(1)}%`);
        expect(m, `${arena}/${pace} median final day`).toBeGreaterThanOrEqual(MEDIAN_BANDS[pace][0]);
        expect(m, `${arena}/${pace} median final day`).toBeLessThanOrEqual(MEDIAN_BANDS[pace][1]);
        expect(o, `${arena}/${pace} opening deaths`).toBeGreaterThanOrEqual(OPENING_BANDS[pace][0]);
        expect(o, `${arena}/${pace} opening deaths`).toBeLessThanOrEqual(OPENING_BANDS[pace][1]);
      }, 180_000);
    }

    test('extremes still finish', () => {
      const bloodbath = applyPace({ ...settingsFor(arena, 'quick'), mode: 'advanced' }, 'quick');
      bloodbath.advanced = { ...bloodbath.advanced, deadliness: 'bloodbath', hazardFrequency: 'chaos' };
      const gentle: GameSettings = { ...settingsFor(arena, 'long'), mode: 'advanced' };
      gentle.advanced = { ...gentle.advanced, deadliness: 'gentle', hazardFrequency: 'never', feast: false, shrink: false };
      for (let seed = 1; seed <= 40; seed++) {
        playChecked(4, 2, seed, bloodbath);
        const s = playChecked(4, 2, seed, gentle);
        expect(s.log.some(p => p.mode === 'feast')).toBe(false);
        expect(s.log.some(p => p.mode === 'arena' && p.hazard !== 'convergence')).toBe(false);
      }
    }, 180_000);

    test('prose and terrain lint finds nothing', () => {
      expect(lint.slice(0, 10)).toEqual([]);
    });

    test('every arena-only and new-hazard template of this arena fires at least once', () => {
      const pool = new Set<string>(ARENAS[arena].hazards.map(h => h.id));
      const special = ALL_TEMPLATES.filter(t => t.arenas?.includes(arena) || t.hazards?.some(h => NEW_HAZARDS.has(h) && pool.has(h)));
      if (arena !== 'wilds') expect(special.length).toBeGreaterThan(10);
      expect(special.map(t => t.id).filter(id => !fired.has(id))).toEqual([]);
    });

    // Console output is hidden in this suite; set SOAK_SUMMARY=<file> to collect the pacing numbers.
    test.runIf(process.env.SOAK_SUMMARY)('summary', async () => {
      (await import('node:fs')).appendFileSync(process.env.SOAK_SUMMARY!, summary.join('\n') + '\n');
    });
  });
}
