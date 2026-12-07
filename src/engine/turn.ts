import { templateText } from './arenas';
import type { Rng } from './rng';
import type {
  Activity, ActionRecord, ActionStep, ClashInfo, EventTemplate, GameState, Health, PhaseMode, SectionRecord, Tribute,
} from './types';
import { applyEffects, planEffects, type Binding } from './effects';
import { optionsFor, type Option, type PhaseEnv } from './select';
import { leadingSubject, render, type TextSubject } from './text';
import { ITEMS } from './catalog';
import { activitiesOf, endsNight, repeatsActivity } from './activities';

const APPROACH_CHANCE = 0.6;
const AFTERMATH_CHANCE = 0.5;
const HAZARD_FOLLOW_UP_CHANCE = 0.5;

/** Counted actions in a unit's turn: normal phases 1–3 (30/45/25%), every special phase 1. */
export function turnLength(mode: PhaseMode, rng: Rng): number {
  if (mode !== 'normal') return 1;
  const r = rng.next();
  return r < 0.30 ? 1 : r < 0.75 ? 2 : 3;
}

export interface TurnResult {
  sections: SectionRecord[];
  deaths: string[];
  /** Everyone who appeared this turn (the acting unit plus anyone pulled into an encounter). */
  actors: string[];
}

const tributeOf = (state: GameState, id: string) => state.tributes.find(t => t.id === id) as Tribute;
const living = (state: GameState, ids: string[]) => ids.filter(id => tributeOf(state, id).alive);
const livingCount = (state: GameState) => state.tributes.filter(t => t.alive).length;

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
  const subjects: Record<string, TextSubject> = { U: subjectOf(b.U.map(id => tributeOf(state, id))) };
  if (b.V.length > 0) subjects.V = subjectOf(b.V.map(id => tributeOf(state, id)));
  for (const k of ['A', 'B', 'C'] as const) {
    const id = b.roles[k];
    if (id) subjects[k] = subjectOf([tributeOf(state, id)]);
  }
  return subjects;
}

/** The single tribute an action's text opens with (its subject), if any. */
function leadId(state: GameState, o: Option): string | null {
  const text = templateText(o.template, state.rules.arena);
  const k = leadingSubject(text);
  if (!k || text.startsWith(`{${k}} and `)) return null;
  if (k === 'A') return o.binding.roles.A ?? null;
  if (k === 'U' && o.binding.U.length === 1) return o.binding.U[0] ?? null;
  return null;
}

/**
 * Which subject (if any) a follow-up action may refer to by pronoun: the section's own subject, or
 * (in an alliance's section) the same member the previous action opened with ("Ava keeps watch.
 * She teaches Kai…"). A single nonbinary tribute becomes "they", which needs a plural verb, so their
 * name is kept unless the template's verbs agree with it.
 */
function pronounFor(state: GameState, o: Option, prevSubject: string | null): string | undefined {
  const text = templateText(o.template, state.rules.arena);
  const k = leadingSubject(text);
  const solo = o.binding.U.length === 1;
  const sameMemberAsBefore = k === 'A' && !!prevSubject && o.binding.roles.A === prevSubject;
  if (!(k === 'U' || (k === 'A' && (solo || sameMemberAsBefore)))) return undefined;
  // "X and Y …" reads badly as "She and Y …" / "They and Y …": keep the name.
  if (text.startsWith(`{${k}} and `)) return undefined;
  const subjectId = k === 'A' ? o.binding.roles.A : o.binding.U[0];
  const singleSubject = k === 'A' || solo;
  const nonbinarySolo = singleSubject && !!subjectId && tributeOf(state, subjectId).gender === 'nonbinary';
  const agreesWithThey = text.startsWith(`{${k}} {${k}#`) || text.startsWith(`{${k}} {${k}|`);
  // A later plain singular verb ("…and wraps it") would read "They clean … and wraps", so keep the name.
  // An adverb may come first ("and quietly cries"), and "doesn't" is singular too.
  const laterPlainVerb = /(\band|\bbut|\bthen|,) (?:(?:[a-z]+ly|still) )?(?:doesn't|(?!(?:as|is|his|its|this|was)\b)[a-z]+s\b)/.test(text.slice(text.indexOf('}') + 1));
  if (nonbinarySolo && (!agreesWithThey || laterPlainVerb)) return undefined;
  return k;
}

/** Plans, renders and applies one chosen option; returns its record. */
function perform(
  state: GameState, o: Option, step: ActionStep, rng: Rng, phaseIndex: number, followUp: boolean, prevSubject: string | null = null,
): ActionRecord {
  const planned = planEffects(state, o.template, o.binding, rng);
  const pronounSubject = followUp ? pronounFor(state, o, prevSubject) : undefined;
  const text = render(templateText(o.template, state.rules.arena), subjectsFor(state, o.binding), planned.vars, { pronounSubject });
  applyEffects(state, planned, phaseIndex);
  return {
    templateId: o.template.id, text, participants: [...o.binding.U, ...o.binding.V], deaths: [...planned.deaths], step,
  };
}

const endsTurn = (t: EventTemplate) =>
  t.effects.some(e => e.kind === 'ally' || e.kind === 'leave' || e.kind === 'disband') || !!t.tags?.includes('betrayal') || endsNight(t) || !!t.wholeTurn;

function zoneOf(state: GameState, ids: string[]): SectionRecord['zone'] {
  const ts = ids.map(id => tributeOf(state, id));
  const t = ts.find(x => x.alive) ?? ts[ts.length - 1];
  return t ? t.zone : null;
}

const HEALTH_RANK: Record<Health, number> = { healthy: 0, injured: 1, critical: 2 };

/**
 * Plays an encounter as approach? → clash → aftermath? and returns its section. `done`: what side A
 * already did this turn, so an aftermath can't have them eat or drink a second time.
 */
function playEncounter(
  state: GameState, clash: Option, env: PhaseEnv, templates: readonly EventTemplate[], rng: Rng, phaseIndex: number,
  done: ReadonlySet<Activity> = new Set(),
): SectionRecord {
  const U = clash.binding.U;
  const V = clash.binding.V;
  const section: SectionRecord = { kind: 'encounter', sideA: [...U], sideB: [...V], zone: null, actions: [] };
  const normal = env.mode === 'normal';

  if (normal && !clash.template.tags?.includes('selfStaged') && rng.chance(APPROACH_CHANCE)) {
    const opts = optionsFor(state, U, [V], env, templates, rng, t => t.role === 'approach');
    if (opts.length > 0) section.actions.push(perform(state, rng.weighted(opts, o => o.weight), 'approach', rng, phaseIndex, false));
  }

  const participants = [...U, ...V];
  const before = new Map(participants.map(id => [id, HEALTH_RANK[tributeOf(state, id).health]]));
  const clashRecord = perform(state, clash, 'clash', rng, phaseIndex, section.actions.length > 0);
  section.actions.push(clashRecord);

  if (normal && livingCount(state) > 1 && rng.chance(AFTERMATH_CHANCE)) {
    const info: ClashInfo = {
      templateId: clash.template.id,
      deaths: [...clashRecord.deaths],
      injured: participants.filter(id => {
        const t = tributeOf(state, id);
        return t.alive && HEALTH_RANK[t.health] > (before.get(id) ?? 0);
      }),
      allied: clash.template.effects.some(e => e.kind === 'ally'),
      itemsMoved: clash.template.effects.some(e => e.kind === 'give' || e.kind === 'take'),
      theft: clash.template.effects.some(e => e.kind === 'take' && e.from === 'B' && e.to === 'A'),
    };
    const opts = optionsFor(state, U, [V], { ...env, clash: info }, templates, rng, t => t.role === 'aftermath' && !repeatsActivity(t, done));
    // If side A lost someone in the clash, name the survivors rather than risk the pronoun reading as the dead.
    const sideAIntact = !clashRecord.deaths.some(d => U.includes(d));
    if (opts.length > 0) section.actions.push(perform(state, rng.weighted(opts, o => o.weight), 'aftermath', rng, phaseIndex, sideAIntact));
  }
  section.zone = zoneOf(state, U);
  return section;
}

/**
 * Plays one unit's turn: up to `turnLength` chained actions. An encounter becomes its own shared
 * section and ends the turn for both sides; alliance-changing actions also end the turn.
 */
export function playTurn(
  state: GameState, unit: string[], partners: string[][], env: PhaseEnv,
  templates: readonly EventTemplate[], rng: Rng, phaseIndex: number,
): TurnResult {
  const result: TurnResult = { sections: [], deaths: [], actors: [...unit] };
  const count = turnLength(env.mode, rng) + (env.mode === 'arena' && rng.chance(HAZARD_FOLLOW_UP_CHANCE) ? 1 : 0);
  let own: SectionRecord | null = null;
  /** The member the previous action in this section opened with. */
  let prevSubject: string | null = null;
  /** What the unit has already done this turn: nobody drinks, eats or beds down for the night twice. */
  const done = new Set<Activity>();
  const closeOwn = () => {
    if (own && own.actions.length > 0) {
      own.zone = zoneOf(state, own.sideA);
      result.sections.push(own);
    }
    own = null;
  };

  for (let i = 0; i < count; i++) {
    const members = living(state, unit);
    if (members.length === 0 || livingCount(state) <= 1) break;
    const hazardFollowUp = env.mode === 'arena' && i > 0;
    const pickEnv: PhaseEnv = hazardFollowUp ? { ...env, mode: 'normal', hazard: null } : env;
    // A section never repeats an action it already contains.
    const usedHere = new Set(own?.actions.map(a => a.templateId) ?? []);
    const firstAction = !own || own.actions.length === 0;
    const filter = (t: EventTemplate) => !usedHere.has(t.id) && !repeatsActivity(t, done) && (firstAction || (!t.opensSection && !t.wholeTurn)) &&
      (hazardFollowUp ? !t.role && !!t.tags?.includes('followUp') : !t.role);
    const livePartners = partners.map(p => living(state, p)).filter(p => p.length > 0);
    const options = optionsFor(state, members, livePartners, pickEnv, templates, rng, filter);
    if (options.length === 0) {
      if (i === 0) throw new Error(`No eligible event for unit [${members.join(', ')}] in ${env.mode}/${env.time}/${env.hazard ?? '-'}`);
      break;
    }
    const choice = rng.weighted(options, o => o.weight);

    if (choice.template.shape === 'meet') {
      closeOwn();
      const section = playEncounter(state, choice, env, templates, rng, phaseIndex, done);
      result.sections.push(section);
      result.deaths.push(...section.actions.flatMap(a => a.deaths));
      for (const id of section.sideB) if (!result.actors.includes(id)) result.actors.push(id);
      return result;
    }

    own ??= { kind: 'unit', sideA: [...members], sideB: [], zone: null, actions: [] };
    // After a death in this section, name the survivors: a pronoun could read as the dead tribute acting.
    const sideA = own.sideA;
    const intact = !own.actions.some(a => a.deaths.some(d => sideA.includes(d)));
    const record = perform(state, choice, 'solo', rng, phaseIndex, own.actions.length > 0 && intact, prevSubject);
    own.actions.push(record);
    for (const a of activitiesOf(choice.template)) done.add(a);
    prevSubject = leadId(state, choice);
    result.deaths.push(...record.deaths);
    if (endsTurn(choice.template)) break;
  }
  closeOwn();
  return result;
}
