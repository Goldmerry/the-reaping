import { createRng } from './rng';
import type { GameState, Setup, Tribute } from './types';
import { pickFreshName, validateSetup } from './setup';

export function newGame(setup: Setup, seed: number): GameState {
  const problems = validateSetup(setup);
  if (problems.length > 0) throw new Error(problems.join(' '));
  const rng = createRng(seed);
  const taken = new Set(setup.tributes.flat().map(t => t.name.trim()).filter(n => n.length > 0));
  const tributes: Tribute[] = [];
  setup.tributes.forEach((row, d) => {
    for (const t of row) {
      let name = t.name.trim();
      if (name.length === 0) {
        name = pickFreshName(rng, taken);
        taken.add(name);
      }
      tributes.push({
        id: `t${tributes.length}`,
        name,
        gender: t.gender,
        district: d + 1,
        image: t.image ? { ...t.image } : null,
        alive: true,
        death: null,
        health: 'healthy',
        hunger: 0,
        thirst: 0,
        inventory: [],
        zone: 'cornucopia',
        allianceId: null,
        grudges: [],
        kills: [],
      });
    }
  });
  return {
    version: 1,
    rng: { ...rng.state },
    day: 1,
    time: 'morning',
    totalTributes: tributes.length,
    tributes,
    alliances: [],
    log: [],
    phasesSinceDeath: 0,
    lastMode: null,
    lastHazard: null,
    feastHeld: false,
    convergenceBoost: 0,
    nextAllianceSeq: 0,
    over: false,
    victorId: null,
  };
}
