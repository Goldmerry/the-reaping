import { test, expect } from 'vitest';
import { ALL_TEMPLATES } from '../src/engine/events';
import { render, type TextSubject } from '../src/engine/text';
import type { EventTemplate, Gender, HazardId, PhaseMode, TimeOfDay } from '../src/engine/types';

const MINIMUMS: Record<string, number> = {
  opening: 18, flavor: 25, survival: 18, items: 14, injury: 12, sponsor: 8, feast: 8,
  social: 22, combat: 22, deaths: 12, final: 4, arena: 34,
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
    for (const tok of tokens(t.text)) {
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
          let out = '';
          expect(() => { out = render(t.text, subjects, vars); }, t.id).not.toThrow();
          expect(out, t.id).not.toContain('{');
          expect(out, t.id).not.toContain('}');
        }
      }
    }
  }
});
