import type { Rng } from './rng';
import type { ActionRecord, EventTemplate, GameState, PhaseRecord, SectionRecord, Tribute } from './types';
import { applyEffects, planEffects, type Binding } from './effects';
import { optionsFor, unitsOf, type PhaseEnv } from './select';
import { render, type TextSubject } from './text';
import { ITEMS } from './catalog';

function subjectOf(ts: Tribute[]): TextSubject {
  const first = ts[0];
  const weapon = ts.length === 1 && first ? first.inventory.find(i => ITEMS[i].kind === 'weapon') : undefined;
  return {
    names: ts.map(t => t.name),
    gender: ts.length === 1 && first ? first.gender : null,
    firstWeapon: weapon ? ITEMS[weapon].name : null,
  };
}

function subjectsFor(state: GameState, b: Binding): Record<string, TextSubject> {
  const get = (id: string) => state.tributes.find(t => t.id === id) as Tribute;
  const subjects: Record<string, TextSubject> = { U: subjectOf(b.U.map(get)) };
  if (b.V.length > 0) subjects.V = subjectOf(b.V.map(get));
  for (const k of ['A', 'B', 'C'] as const) {
    const id = b.roles[k];
    if (id) subjects[k] = subjectOf([get(id)]);
  }
  return subjects;
}

export function resolvePhase(
  state: GameState,
  env: PhaseEnv & { title?: string; intro?: string | null },
  templates: readonly EventTemplate[],
  rng: Rng,
): PhaseRecord {
  const phaseIndex = state.log.length;
  const record: PhaseRecord = {
    day: state.day, time: state.time, mode: env.mode, hazard: env.hazard,
    title: env.title ?? '', intro: env.intro ?? null, sections: [], deaths: [],
  };
  const isAlive = (id: string) => state.tributes.find(t => t.id === id)?.alive === true;
  const livingCount = () => state.tributes.filter(t => t.alive).length;
  const used = new Set<string>();
  const units = rng.shuffle(unitsOf(state));

  for (const original of units) {
    if (livingCount() <= 1) break;
    const unit = original.filter(id => isAlive(id) && !used.has(id));
    if (unit.length === 0) continue;
    const partners = units
      .filter(u => u !== original)
      .map(u => u.filter(id => isAlive(id) && !used.has(id)))
      .filter(u => u.length > 0);
    const options = optionsFor(state, unit, partners, env, templates, rng);
    if (options.length === 0) {
      throw new Error(`No eligible event for unit [${unit.join(', ')}] in ${env.mode}/${env.time}/${env.hazard ?? '-'}`);
    }
    const choice = rng.weighted(options, o => o.weight);
    const planned = planEffects(state, choice.template, choice.binding, rng);
    const text = render(choice.template.text, subjectsFor(state, choice.binding), planned.vars);
    applyEffects(state, planned, phaseIndex);
    const participants = [...choice.binding.U, ...choice.binding.V];
    participants.forEach(id => used.add(id));
    const isMeet = choice.template.shape === 'meet';
    const action: ActionRecord = {
      templateId: choice.template.id, text, participants, deaths: [...planned.deaths], step: isMeet ? 'clash' : 'solo',
    };
    const sideA = choice.binding.U.map(id => state.tributes.find(t => t.id === id) as Tribute);
    const zoneOf = sideA.find(t => t.alive) ?? sideA[sideA.length - 1];
    const section: SectionRecord = {
      kind: isMeet ? 'encounter' : 'unit', sideA: [...choice.binding.U], sideB: isMeet ? [...choice.binding.V] : [],
      zone: zoneOf ? zoneOf.zone : null, actions: [action],
    };
    record.sections.push(section);
    record.deaths.push(...planned.deaths);
  }
  return record;
}
