import { expect } from 'vitest';
import { advance, newGame } from '../src/engine/game';
import { ALL_TEMPLATES } from '../src/engine/events';
import { ARENAS } from '../src/engine/arenas';
import { activitiesOf } from '../src/engine/activities';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import { getStats } from '../src/engine/stats';
import type { GameSettings, GameState } from '../src/engine/types';

/** Shared soak machinery: invariant checks and prose lint. Collectors are per test file (vitest isolates modules). */
export const fired = new Map<string, number>();
export const BY_ID = new Map(ALL_TEMPLATES.map(t => [t.id, t]));
export const advanceMs48: number[] = [];
export const soloCounts = [0, 0, 0, 0];
export const lint: string[] = [];
export const nb = { sections: 0, allNamed: 0 };
export const grp = { sections: 0, sameName: 0 };
const PRONOUN_START = /^(She|He|They)/;

/** Prose checks over one phase's sections (consistency is the product's top priority). */
export function lintPhase(s: GameState, rec: GameState['log'][number]): void {
  const forbidden = ARENAS[s.rules.arena].forbidden;
  if (forbidden && rec.intro && forbidden.test(rec.intro)) lint.push(`terrain (${s.rules.arena}) intro: ${rec.intro}`);
  // Tribute names ("Moss", "River") are not terrain: blank them out before checking.
  const unnamed = (text: string) => s.tributes.reduce((t, x) => t.split(x.name).join('_'), text);
  if (forbidden) for (const a of rec.sections.flatMap(x => x.actions)) if (forbidden.test(unnamed(a.text))) lint.push(`terrain (${s.rules.arena}): ${a.text}`);
  for (const sec of rec.sections) {
    let sideADied = false;
    // Nobody eats, drinks or beds down twice in one section; openers come first and the night's rest comes last.
    const seen = new Map<string, string>();
    sec.actions.forEach((a, i) => {
      const t = BY_ID.get(a.templateId);
      if (!t) return;
      for (const act of activitiesOf(t)) {
        const before = seen.get(act);
        if (before) lint.push(`${act} twice in a section: ${before} | ${a.text}`);
        seen.set(act, a.text);
      }
      if (t.wholeTurn && sec.actions.length > 1) lint.push(`whole-turn action with company: ${sec.actions.map(x => x.text).join(' | ')}`);
      if (t.opensSection && i > 0) lint.push(`opener not first: ${sec.actions.map(x => x.text).join(' | ')}`);
      if (activitiesOf(t).has('night') && i < sec.actions.length - 1) lint.push(`action after the night's rest: ${sec.actions.map(x => x.text).join(' | ')}`);
    });
    sec.actions.forEach((a, i) => {
      if (/[.!?] [a-z]/.test(a.text)) lint.push(`lowercase sentence: ${a.text}`);
      // "-ss" verbs ("They pass") are plural already.
      if (/^They [a-z]*[^s]s /.test(a.text)) lint.push(`they + singular verb: ${a.text}`);
      if (/^They /.test(a.text) && / (and|but|then) (wraps|repacks|kills|slips|waits|escapes|disappears|counts|wounds|takes|vanishes|swings|sprints|roasts|packs|heads|drinks|digs|cuts|cracks|bandages|grits|holds|drops|falls|follows|fires|finishes|lands|lets|makes|mutters|pulls|signals|sleeps|strikes|swears|wrenches) /.test(a.text)) lint.push(`they + later singular verb: ${a.text}`);
      if (/^They /.test(a.text) && /(\b(and|but|then) (?:[a-z]+ly |still )(?!(?:is|was|has)\b)[a-z]+s\b|\band doesn't\b)/.test(a.text)) lint.push(`they + adverb + singular verb: ${a.text}`);
      if (i > 0 && sideADied && PRONOUN_START.test(a.text)) lint.push(`pronoun after a death: ${sec.actions.map(x => x.text).join(' | ')}`);
      if (a.deaths.some(d => sec.sideA.includes(d))) sideADied = true;
      const prev = sec.actions[i - 1];
      if (prev && (a.templateId === 'aftermath.prize' || a.templateId === 'aftermath.get-it-back') &&
        (prev.templateId === 'items.trade' || prev.templateId === 'social.ally-gift')) lint.push(`theft aftermath after a gift: ${prev.text} | ${a.text}`);
      if (prev && prev.step === 'approach' && BY_ID.get(a.templateId)?.tags?.includes('selfStaged')) lint.push(`approach before self-staged clash: ${prev.text} | ${a.text}`);
    });
    const solo = sec.kind === 'unit' && sec.sideA.length === 1 && sec.actions.length > 1 ? s.tributes.find(t => t.id === sec.sideA[0]) : undefined;
    if (sec.kind === 'unit' && sec.sideA.length > 1 && sec.actions.length > 1) {
      grp.sections++;
      const names = sec.sideA.map(id => s.tributes.find(t => t.id === id)!.name);
      // A line "opens with" a member only when that member alone is the subject ("Ava and Kai …" is the group).
      const opener = (text: string) => names.find(n =>
        (text.startsWith(n + ' ') || text.startsWith(n + "'s ")) && !text.startsWith(n + ' and ') && !text.startsWith(n + ', '));
      const first = opener(sec.actions[0]!.text);
      if (first && sec.actions.every(a => opener(a.text) === first)) grp.sameName++;
    }
    if (solo?.gender === 'nonbinary') {
      nb.sections++;
      if (sec.actions.every(a => a.text.startsWith(solo.name + ' ') || a.text.startsWith(solo.name + "'s "))) nb.allNamed++;
    }
  }
}
/** Plays one Games to the end, checking every invariant after each phase. */
export function playChecked(districts: number, per: number, seed: number, settings?: GameSettings): GameState {
  const base = randomizeSetup(resizeSetup(defaultSetup(), districts, per), createRng(seed + 7919));
  const setup = settings ? { ...base, settings } : base;
  const s = newGame(setup, seed);
  let phases = 0;
  while (!s.over) {
    const aliveBefore = new Set(s.tributes.filter(t => t.alive).map(t => t.id));
    const alliancesBefore = new Map<string, string[]>();
    for (const t of s.tributes) {
      if (t.alive && t.allianceId) alliancesBefore.set(t.allianceId, [...(alliancesBefore.get(t.allianceId) ?? []), t.id]);
    }
    const t0 = performance.now();
    const rec = advance(s);
    if (s.totalTributes === 48) advanceMs48.push(performance.now() - t0);
    phases++;
    lintPhase(s, rec);
    // Turn limits per phase mode, and encounter step structure.
    for (const sec of rec.sections) {
      const steps = sec.actions.map(a => a.step);
      if (sec.kind === 'unit') {
        expect(steps.every(x => x === 'solo')).toBe(true);
        const n = sec.actions.length;
        if (rec.mode === 'normal') { expect(n).toBeLessThanOrEqual(3); soloCounts[n]!++; }
        if (rec.mode === 'opening' || rec.mode === 'feast') expect(n).toBe(1);
        if (rec.mode === 'arena') {
          expect(n).toBeLessThanOrEqual(2);
          if (n === 2) expect(BY_ID.get(sec.actions[1]!.templateId)?.tags).toContain('followUp');
        }
        // A turn ends right after an alliance-changing action.
        sec.actions.slice(0, -1).forEach(a => {
          const t = BY_ID.get(a.templateId)!;
          const changes = t.effects.some(e => e.kind === 'ally' || e.kind === 'leave' || e.kind === 'disband') || !!t.tags?.includes('betrayal');
          expect(changes, a.templateId).toBe(false);
        });
      } else {
        expect(['clash', 'approach,clash', 'clash,aftermath', 'approach,clash,aftermath']).toContain(steps.join(','));
        if (rec.mode !== 'normal') expect(steps).toEqual(['clash']);
      }
    }
    // Within the phase, nobody acts after the action that killed them.
    const deadInPhase = new Set<string>();
    for (const a of rec.sections.flatMap(x => x.actions)) {
      const actingIds = a.step === 'aftermath' ? [] : a.participants;
      for (const id of actingIds) expect(deadInPhase.has(id), `${id} acted after dying`).toBe(false);
      a.deaths.forEach(d => deadInPhase.add(d));
    }
    const seen = rec.sections.flatMap(sec => [...sec.sideA, ...sec.sideB]);
    // Participants are living at phase start; each is in at most one unit and one encounter section.
    for (const id of seen) expect(aliveBefore.has(id)).toBe(true);
    const unitIds = rec.sections.filter(x => x.kind === 'unit').flatMap(x => x.sideA);
    const encIds = rec.sections.filter(x => x.kind === 'encounter').flatMap(x => [...x.sideA, ...x.sideB]);
    expect(new Set(unitIds).size).toBe(unitIds.length);
    expect(new Set(encIds).size).toBe(encIds.length);
    // Everyone living at phase start appears, unless the Games ended mid-phase.
    if (!s.over) expect(new Set(seen).size).toBe(aliveBefore.size);
    // Allies at phase start act together: any side holding one of them holds every one still alive then.
    const diedSoFar = new Set<string>();
    for (const sec of rec.sections) {
      for (const side of [sec.sideA, sec.sideB]) {
        for (const members of alliancesBefore.values()) {
          if (side.some(id => members.includes(id))) {
            for (const m of members) if (!diedSoFar.has(m)) expect(side).toContain(m);
          }
        }
      }
      sec.actions.forEach(a => a.deaths.forEach(d => diedSoFar.add(d)));
    }
    for (const e of rec.sections.flatMap(s => s.actions)) fired.set(e.templateId, (fired.get(e.templateId) ?? 0) + 1);
    expect(s.day).toBeLessThanOrEqual(40);
  }
  // Nobody appears after their death.
  s.log.forEach((rec, i) => {
    for (const id of rec.sections.flatMap(s => s.actions).flatMap(e => e.participants)) {
      const d = s.tributes.find(t => t.id === id)!.death;
      if (d) expect(d.phaseIndex).toBeGreaterThanOrEqual(i);
    }
  });
  const living = s.tributes.filter(t => t.alive);
  expect(living).toHaveLength(1);
  expect(s.victorId).toBe(living[0]!.id);
  expect(getStats(s).placements).toHaveLength(s.totalTributes);
  expect(phases).toBe(s.log.length);
  return s;
}
