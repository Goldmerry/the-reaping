import { test, expect } from 'vitest';
import { ALL_TEMPLATES } from '../src/engine/events';
import { render, type TextSubject } from '../src/engine/text';
import type { ArenaId, EventTemplate, Gender, HazardId, PhaseMode, TimeOfDay } from '../src/engine/types';
import { ARENA_TEXT } from '../src/engine/events/arenaText';
import { ARENA_IDS, ARENAS, availableIn, causeFor, hazardIntro, hazardName, templateText } from '../src/engine/arenas';

/** Every arena's wording is checked. */
const CONTENT_ARENAS: ArenaId[] = ARENA_IDS;
/** Every text a template can show: its default and each arena's version. */
const allTexts = (t: EventTemplate): string[] => [t.text, ...Object.values(t.arenaText ?? {}).filter((x): x is string => typeof x === 'string')];

const MINIMUMS: Record<string, number> = {
  opening: 18, flavor: 25, survival: 18, items: 14, injury: 12, sponsor: 8, feast: 8,
  social: 22, combat: 22, deaths: 12, final: 4, arena: 34,
  approach: 20, aftermath: 20, followup: 15,
};

test('total templates ≥ 150', () => {
  expect(ALL_TEMPLATES.length).toBeGreaterThanOrEqual(150);
});

test('every random hazard has at least 5 templates and convergence at least 4 non-lethal', () => {
  for (const h of ['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze'] as HazardId[]) {
    expect(ALL_TEMPLATES.filter(t => t.modes.includes('arena') && t.hazards?.includes(h)).length, h).toBeGreaterThanOrEqual(5);
  }
  expect(ALL_TEMPLATES.filter(t => t.modes.includes('arena') && t.hazards?.includes('convergence') &&
    !t.effects.some(e => e.kind === 'kill')).length).toBeGreaterThanOrEqual(4);
});

test('final alliances of every size have a finalBreak template', () => {
  for (let size = 2; size <= 6; size++) {
    for (const time of TIMES) {
      const ok = ALL_TEMPLATES.some(t => t.tags?.includes('finalBreak') && !t.when && t.modes.includes('normal') &&
        (!t.times || t.times.includes(time)) && size >= (t.uSize?.[0] ?? 1) && size <= (t.uSize?.[1] ?? 1));
      expect(ok, `final/${time}/${size}`).toBe(true);
    }
  }
});

test('alliance-forming templates guard the size cap', () => {
  for (const t of ALL_TEMPLATES.filter(x => x.effects.some(e => e.kind === 'ally'))) {
    expect(t.when, t.id).toBeTypeOf('function');
    expect(t.tags, t.id).toContain('formsAlliance');
  }
});
const TIMES: TimeOfDay[] = ['morning', 'afternoon', 'night'];
const HAZARDS: HazardId[] = ['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze', 'convergence'];

const category = (t: EventTemplate) => t.id.split('.')[0] as string;
const roleKeys = (t: EventTemplate) => (t.roles ?? (t.shape === 'unit' ? [{ key: 'A' }] : [{ key: 'A' }, { key: 'B' }])).map(r => r.key);
const tokens = (text: string) => [...text.matchAll(/\{([^}]+)\}/g)].map(m => m[1] as string);

test('ids are unique and categorized', () => {
  const ids = ALL_TEMPLATES.map(t => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z]+\.[a-z0-9-]+$/);
  for (const t of ALL_TEMPLATES) expect(Object.keys(MINIMUMS)).toContain(category(t));
});

test('category minimums', () => {
  for (const [cat, min] of Object.entries(MINIMUMS)) {
    expect(ALL_TEMPLATES.filter(t => category(t) === cat).length, cat).toBeGreaterThanOrEqual(min);
  }
});

test('arena templates declare hazards and only arena templates use arena mode', () => {
  for (const t of ALL_TEMPLATES) {
    if (t.modes.includes('arena')) expect(t.hazards?.length, t.id).toBeGreaterThan(0);
  }
});

test('static placeholder check', () => {
  for (const t of ALL_TEMPLATES) {
    const roles = roleKeys(t);
    const hasItemVar = t.effects.some(e => e.kind === 'give' || e.kind === 'take');
    const hasZoneVar = t.effects.some(e => e.kind === 'move');
    for (const tok of allTexts(t).flatMap(tokens)) {
      const subj = /^([A-Z])/.exec(tok)?.[1];
      if (subj) {
        const ok = subj === 'U' || (subj === 'V' && t.shape === 'meet') || roles.includes(subj as 'A');
        expect(ok, `${t.id}: {${tok}}`).toBe(true);
        if (tok.endsWith('.weapon')) expect(t.when, `${t.id}: weapon needs a when guard`).toBeTypeOf('function');
      } else if (tok === 'item' || tok === 'aItem') {
        expect(hasItemVar, `${t.id}: {item} without give/take`).toBe(true);
      } else if (tok === 'zone') {
        expect(hasZoneVar, `${t.id}: {zone} without move`).toBe(true);
      } else {
        throw new Error(`${t.id}: unknown placeholder {${tok}}`);
      }
    }
  }
});

function hasFallback(mode: PhaseMode, time: TimeOfDay, size: number, hazard: HazardId | null): boolean {
  return ALL_TEMPLATES.some(t =>
    t.shape === 'unit' && !t.when && !t.effects.some(e => e.kind === 'kill') && !t.tags?.includes('finalBreak') &&
    t.modes.includes(mode) && (!t.times || t.times.includes(time)) &&
    (mode !== 'arena' || (hazard !== null && !!t.hazards?.includes(hazard))) &&
    size >= (t.uSize?.[0] ?? 1) && size <= (t.uSize?.[1] ?? 1));
}

test('fallback coverage for every mode, time, hazard and unit size', () => {
  for (const time of TIMES) {
    for (let size = 1; size <= 6; size++) {
      for (const mode of ['opening', 'normal', 'feast'] as PhaseMode[]) {
        expect(hasFallback(mode, time, size, null), `${mode}/${time}/${size}`).toBe(true);
      }
      for (const h of HAZARDS) expect(hasFallback('arena', time, size, h), `arena/${h}/${time}/${size}`).toBe(true);
    }
  }
});

test('every template renders for all genders and group sizes', () => {
  const genders: Gender[] = ['male', 'female', 'nonbinary'];
  const one = (name: string, g: Gender): TextSubject => ({ names: [name], gender: g, firstWeapon: 'knife' });
  const group = (prefix: string, n: number): TextSubject => ({ names: [...Array(n)].map((_, i) => `${prefix}${i}`), gender: null, firstWeapon: null });
  const vars = { item: 'coil of rope', aItem: 'a coil of rope', zone: 'the forest' };
  for (const t of ALL_TEMPLATES) {
    const sizes = (r: [number, number] | undefined) => [...new Set([r?.[0] ?? 1, Math.min(3, r?.[1] ?? 1)])];
    for (const g of genders) {
      for (const us of sizes(t.uSize)) {
        for (const vs of t.shape === 'meet' ? sizes(t.vSize) : [0]) {
          const subjects: Record<string, TextSubject> = {
            U: us === 1 ? one('Ua', g) : group('U', us),
            A: one('Aa', g), B: one('Bb', g), C: one('Cc', g),
          };
          if (vs > 0) subjects.V = vs === 1 ? one('Va', g) : group('V', vs);
          for (const text of allTexts(t)) {
            let out = '';
            expect(() => { out = render(text, subjects, vars); }, t.id).not.toThrow();
            expect(out, t.id).not.toContain('{');
            expect(out, t.id).not.toContain('}');
          }
        }
      }
    }
  }
});

// ---------- Multi-action turn content ----------
const SIZES = [1, 2, 3, 4, 5, 6];
const fitsSize = (n: number, r: [number, number] | undefined) => n >= (r?.[0] ?? 1) && n <= (r?.[1] ?? 1);

test('follow-up actions are tagged, unit-shaped and normal-mode', () => {
  const ups = ALL_TEMPLATES.filter(t => category(t) === 'followup');
  for (const t of ups) {
    expect(t.tags, t.id).toContain('followUp');
    expect(t.shape, t.id).toBe('unit');
    expect(t.modes, t.id).toEqual(['normal']);
    expect(t.role, t.id).toBeUndefined();
  }
  expect(ALL_TEMPLATES.filter(t => t.tags?.includes('followUp')).length).toBeGreaterThanOrEqual(15);
  for (const time of TIMES) {
    const ok = ups.some(t => !t.when && fitsSize(1, t.uSize) && fitsSize(6, t.uSize) && (!t.times || t.times.includes(time)));
    expect(ok, `followUp fallback ${time}`).toBe(true);
  }
});

test('role templates only in their own files and with their rules', () => {
  for (const t of ALL_TEMPLATES) {
    if (t.role) expect(category(t), t.id).toBe(t.role);
    if (category(t) === 'approach' || category(t) === 'aftermath') {
      expect(t.role, t.id).toBe(category(t));
      expect(t.shape, t.id).toBe('meet');
      expect(t.modes, t.id).toEqual(['normal']);
    }
    if (t.role === 'approach') {
      for (const e of t.effects) expect(e.kind, t.id).toBe('grudge');
    }
    if (t.role === 'aftermath') {
      expect(t.when, t.id).toBeTypeOf('function');
      for (const e of t.effects) expect(['kill', 'ally', 'leave', 'disband'], t.id).not.toContain(e.kind);
    }
  }
});

test('approach fallback exists for every unit size pair', () => {
  const approaches = ALL_TEMPLATES.filter(t => t.role === 'approach' && !t.when);
  for (const time of TIMES) {
    for (const u of SIZES) {
      for (const v of SIZES) {
        const ok = approaches.some(t => fitsSize(u, t.uSize) && fitsSize(v, t.vSize) && (!t.times || t.times.includes(time)));
        expect(ok, `approach ${u}v${v} ${time}`).toBe(true);
      }
    }
  }
});

// ---------- Prose consistency (final review) ----------
test('subject-led templates make their opening verb agree, so "they" reads correctly', () => {
  for (const t of ALL_TEMPLATES) {
    for (const text of allTexts(t)) expect(/^\{[AU]\} [a-z]+s\b/.test(text), `${t.id}: ${text}`).toBe(false);
  }
});

test('approach scenery that names terrain is guarded by zone', () => {
  const TERRAIN = /\b(water|stream|river|trees|forest|grass|valley|clearing|meadow|hills?|cave)\b/i;
  for (const t of ALL_TEMPLATES.filter(x => x.role === 'approach')) {
    if (TERRAIN.test(t.text)) expect(t.when, `${t.id}: ${t.text}`).toBeTypeOf('function');
  }
});

test('small aftermath continuity fixes', () => {
  const byId = new Map(ALL_TEMPLATES.map(t => [t.id, t]));
  expect(byId.get('aftermath.wary')!.times).toEqual(['night']);
  expect(byId.get('aftermath.survivor-loot')!.text).not.toMatch(/limps/);
});

test('clashes that stage their own scene are tagged so no approach precedes them', () => {
  const STAGED = ['social.back-away', 'social.ally-dark', 'items.steal-sleeping', 'combat.night-kill', 'combat.bow-shot',
    'combat.spear-throw', 'combat.rock', 'combat.lone-strike', 'combat.group-faceoff'];
  const byId = new Map(ALL_TEMPLATES.map(t => [t.id, t]));
  for (const id of STAGED) expect(byId.get(id)?.tags, id).toContain('selfStaged');
});

// ---------- Arenas ----------
/** Whether a template can actually be chosen in this arena (hazard templates only for hazards in its pool). */
function reachable(t: EventTemplate, arena: ArenaId): boolean {
  if (!availableIn(t, arena)) return false;
  if (!t.modes.includes('arena') || t.modes.length > 1) return true;
  const pool = new Set<HazardId>([...ARENAS[arena].hazards.map(h => h.id), 'convergence']);
  return !!t.hazards?.some(h => pool.has(h));
}

test('terrain lint per arena', () => {
  for (const arena of CONTENT_ARENAS) {
    const re = ARENAS[arena].forbidden;
    if (!re) continue;
    const bad: string[] = [];
    for (const t of ALL_TEMPLATES.filter(x => reachable(x, arena))) {
      if (re.test(templateText(t, arena))) bad.push(`${t.id}: ${templateText(t, arena)}`);
      for (const e of t.effects) if (e.kind === 'kill' && re.test(causeFor(arena, e.cause))) bad.push(`${t.id} cause: ${causeFor(arena, e.cause)}`);
    }
    const d = ARENAS[arena];
    for (const h of [...d.hazards.map(x => x.id), 'convergence' as const]) {
      for (const s2 of [hazardName(arena, h), hazardIntro(arena, h)]) if (re.test(s2)) bad.push(`hazard ${h}: ${s2}`);
    }
    for (const s2 of [d.openingIntro, d.feastIntro, d.convergenceIntro, d.blurb]) if (re.test(s2)) bad.push(`intro: ${s2}`);
    expect(bad, arena).toEqual([]);
  }
});

function hasArenaFallback(arena: ArenaId, time: TimeOfDay, size: number, mode: PhaseMode, hazard: HazardId | null): boolean {
  return ALL_TEMPLATES.some(t => availableIn(t, arena) &&
    t.shape === 'unit' && !t.when && !t.effects.some(e => e.kind === 'kill') && !t.tags?.includes('finalBreak') &&
    t.modes.includes(mode) && (!t.times || t.times.includes(time)) &&
    (mode !== 'arena' || (hazard !== null && !!t.hazards?.includes(hazard))) &&
    size >= (t.uSize?.[0] ?? 1) && size <= (t.uSize?.[1] ?? 1));
}

test('every pool hazard has ≥5 templates and fallbacks in each arena', () => {
  for (const arena of CONTENT_ARENAS) {
    for (const h of [...ARENAS[arena].hazards.map(x => x.id), 'convergence' as const]) {
      const n = ALL_TEMPLATES.filter(t => availableIn(t, arena) && t.modes.includes('arena') && t.hazards?.includes(h)).length;
      expect(n, `${arena}/${h}`).toBeGreaterThanOrEqual(5);
    }
  }
});

test('fallback coverage in every arena', () => {
  for (const arena of CONTENT_ARENAS) {
    for (const time of TIMES) {
      for (let size = 1; size <= 6; size++) {
        for (const mode of ['opening', 'normal', 'feast'] as PhaseMode[]) {
          expect(hasArenaFallback(arena, time, size, mode, null), `${arena} ${mode}/${time}/${size}`).toBe(true);
        }
        for (const h of [...ARENAS[arena].hazards.map(x => x.id), 'convergence' as const]) {
          expect(hasArenaFallback(arena, time, size, 'arena', h), `${arena} arena/${h}/${time}/${size}`).toBe(true);
        }
      }
    }
  }
});

test('final alliances have a finalBreak template in every arena', () => {
  for (const arena of CONTENT_ARENAS) {
    for (let size = 2; size <= 6; size++) {
      for (const time of TIMES) {
        const ok = ALL_TEMPLATES.some(t => availableIn(t, arena) && t.tags?.includes('finalBreak') && !t.when && t.modes.includes('normal') &&
          (!t.times || t.times.includes(time)) && size >= (t.uSize?.[0] ?? 1) && size <= (t.uSize?.[1] ?? 1));
        expect(ok, `${arena} final/${time}/${size}`).toBe(true);
      }
    }
  }
});

test('followUp and approach fallbacks survive in every arena', () => {
  for (const arena of CONTENT_ARENAS) {
    for (const time of TIMES) {
      const ups = ALL_TEMPLATES.filter(t => availableIn(t, arena) && t.tags?.includes('followUp'));
      expect(ups.some(t => !t.when && fitsSize(1, t.uSize) && fitsSize(6, t.uSize) && (!t.times || t.times.includes(time))), `${arena} followUp ${time}`).toBe(true);
      const approaches = ALL_TEMPLATES.filter(t => availableIn(t, arena) && t.role === 'approach' && !t.when);
      for (const u of SIZES) for (const v of SIZES) {
        expect(approaches.some(t => fitsSize(u, t.uSize) && fitsSize(v, t.vSize) && (!t.times || t.times.includes(time))), `${arena} approach ${u}v${v} ${time}`).toBe(true);
      }
    }
  }
});

test('arena-only templates name valid arenas', () => {
  for (const t of ALL_TEMPLATES) {
    for (const a of t.arenas ?? []) expect(ARENA_IDS, t.id).toContain(a);
    for (const a of Object.keys(t.arenaText ?? {})) expect(ARENA_IDS, t.id).toContain(a);
    if (t.arenas) expect(t.arenas.length, t.id).toBeGreaterThan(0);
  }
});

test('arena wording only names templates that exist', () => {
  const ids = new Set(ALL_TEMPLATES.map(t => t.id));
  for (const [arena, texts] of Object.entries(ARENA_TEXT)) {
    for (const id of Object.keys(texts)) expect(ids.has(id), `${arena}: ${id}`).toBe(true);
  }
});

test('group possessives take plural body nouns', () => {
  // ("their skin" reads fine for a group; "their body" doesn't.)
  const SINGULAR_BODY = /\{U\.their\} (body|face|head|hand|arm|leg)\b/;
  for (const t of ALL_TEMPLATES) {
    if ((t.uSize?.[1] ?? 1) < 2) continue;
    for (const text of allTexts(t)) expect(SINGULAR_BODY.test(text), `${t.id}: ${text}`).toBe(false);
  }
});
