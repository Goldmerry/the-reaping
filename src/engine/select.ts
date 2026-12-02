import { ARENAS, availableIn } from './arenas';
import type { Rng } from './rng';
import type { ClashInfo, Ctx, EventTemplate, GameState, HazardId, PhaseMode, RoleKey, TimeOfDay, Tribute, UnitKey } from './types';
import type { Binding } from './effects';
import { endgameFactor, isHungry, isHurt, isThirsty, sameDistrict } from './conditions';

export interface Option { template: EventTemplate; binding: Binding; weight: number }

export interface PhaseEnv {
  mode: PhaseMode;
  time: TimeOfDay;
  hazard: HazardId | null;
  /** Living tributes at phase start. */
  alive: number;
  /** Every living tribute is in one alliance: that alliance may only use finalBreak templates. */
  finalAlliance: boolean;
  encounterBoost: number;
  /** Set while choosing an aftermath. */
  clash?: ClashInfo;
}

const byId = (state: GameState) => new Map(state.tributes.map(t => [t.id, t]));

/** Each living alliance is one unit; every living solo tribute is its own unit. */
export function unitsOf(state: GameState): string[][] {
  const units: string[][] = [];
  const seen = new Set<string>();
  for (const t of state.tributes) {
    if (!t.alive || seen.has(t.id)) continue;
    if (t.allianceId) {
      const members = state.tributes.filter(m => m.alive && m.allianceId === t.allianceId).map(m => m.id);
      members.forEach(m => seen.add(m));
      units.push(members);
    } else {
      seen.add(t.id);
      units.push([t.id]);
    }
  }
  return units;
}

const fits = (size: number, range: [number, number] | undefined) => {
  const [lo, hi] = range ?? [1, 1];
  return size >= lo && size <= hi;
};

function isCandidate(t: EventTemplate, env: PhaseEnv, finalUnit: boolean): boolean {
  if (!t.modes.includes(env.mode)) return false;
  if (t.times && !t.times.includes(env.time)) return false;
  if (env.mode === 'arena' && !(env.hazard && t.hazards?.includes(env.hazard))) return false;
  const isFinal = t.tags?.includes('finalBreak') ?? false;
  return finalUnit ? isFinal : !isFinal;
}

function defaultRoles(t: EventTemplate): { key: RoleKey; from: UnitKey }[] {
  if (t.roles) return t.roles;
  return t.shape === 'unit' ? [{ key: 'A', from: 'U' }] : [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }];
}

/** All distinct assignments of roles to tributes from their units. */
function enumerateBindings(roles: { key: RoleKey; from: UnitKey }[], U: string[], V: string[]): Partial<Record<RoleKey, string>>[] {
  const out: Partial<Record<RoleKey, string>>[] = [];
  const walk = (i: number, acc: Partial<Record<RoleKey, string>>, used: Set<string>) => {
    if (i === roles.length) { out.push({ ...acc }); return; }
    const r = roles[i]!;
    for (const id of r.from === 'U' ? U : V) {
      if (used.has(id)) continue;
      acc[r.key] = id; used.add(id);
      walk(i + 1, acc, used);
      used.delete(id); delete acc[r.key];
    }
  };
  walk(0, {}, new Set());
  return out;
}

function deathCount(t: EventTemplate, b: Binding): number {
  const dead = new Set<string>();
  for (const e of t.effects) {
    if (e.kind !== 'kill') continue;
    const ids = e.who === 'U' ? b.U : e.who === 'V' ? b.V : [b.roles[e.who]].filter((x): x is string => !!x);
    ids.forEach(id => dead.add(id));
  }
  return dead.size;
}

export function makeCtx(state: GameState, env: PhaseEnv, b: Binding, map = byId(state)): Ctx {
  const get = (id: string | undefined) => (id ? map.get(id) : undefined);
  return {
    state, mode: env.mode, time: env.time, hazard: env.hazard,
    U: b.U.map(id => map.get(id) as Tribute), V: b.V.map(id => map.get(id) as Tribute),
    A: get(b.roles.A), B: get(b.roles.B), C: get(b.roles.C),
    alive: env.alive,
    ...(env.clash ? { clash: env.clash } : {}),
  };
}

function modifiedWeight(t: EventTemplate, c: Ctx, env: PhaseEnv, state: GameState): number {
  let w = typeof t.weight === 'function' ? t.weight(c) : t.weight;
  if (w <= 0) return 0;
  const { rules } = state;
  if (t.effects.some(e => e.kind === 'kill')) {
    w *= 1 + 0.25 * (state.day - 1) + 0.25 * state.phasesSinceDeath;
    if (state.day >= 30) w *= 5;
    w *= rules.killMultiplier;
  }
  if (t.shape === 'meet') w *= 1 + env.encounterBoost;
  const tags = t.tags ?? [];
  if (tags.includes('betrayal')) w *= 1 + 2 * endgameFactor(c);
  if (tags.includes('formsAlliance') && c.A && c.B && sameDistrict(c.A, c.B)) w *= 3;
  if (tags.includes('sponsor') && [...c.U, ...c.V].some(x => isHurt(x) || isHungry(x) || isThirsty(x))) w *= 3;
  if (tags.includes('revenge')) w *= 4;
  if (tags.includes('formsAlliance')) w *= rules.allianceMultiplier;
  const nudges = ARENAS[rules.arena].tagWeights;
  for (const tag of tags) w *= nudges[tag] ?? 1;
  return w;
}

export function optionsFor(
  state: GameState, unit: string[], partners: string[][], env: PhaseEnv, templates: readonly EventTemplate[], rng: Rng,
  /** When given, decides which templates are considered (including role templates); otherwise role templates are excluded. */
  filter?: (t: EventTemplate) => boolean,
): Option[] {
  const map = byId(state);
  const alive = state.tributes.filter(t => t.alive).length;
  const finalUnit = env.finalAlliance && unit.length > 1 && unit.length === alive;
  const zone = map.get(unit[0] as string)?.zone;
  // Aftermaths belong to an encounter that already happened, so the other side may have fled elsewhere.
  const partnersHere = env.clash ? partners : partners.filter(p => map.get(p[0] as string)?.zone === zone);
  const options: Option[] = [];

  // A meet template's weight is shared across nearby partners, so crowds raise encounter odds
  // at most 3× instead of letting every partner add a full option.
  const meetShare = partnersHere.length > 0 ? Math.min(partnersHere.length, 3) / partnersHere.length : 0;

  const consider = (t: EventTemplate, V: string[]) => {
    const roles = defaultRoles(t);
    const valid: Option[] = [];
    for (const roleMap of enumerateBindings(roles, unit, V)) {
      const binding: Binding = { U: [...unit], V: [...V], roles: roleMap };
      if (alive - deathCount(t, binding) < 1) continue;
      const c = makeCtx(state, env, binding, map);
      if (t.when && !t.when(c)) continue;
      const weight = modifiedWeight(t, c, env, state) * (t.shape === 'meet' ? meetShare : 1);
      if (weight > 0) valid.push({ template: t, binding, weight });
    }
    if (valid.length > 0) options.push(rng.pick(valid));
  };

  for (const t of templates) {
    if (filter ? !filter(t) : !!t.role) continue;
    if (!availableIn(t, state.rules.arena)) continue;
    if (!isCandidate(t, env, finalUnit) || !fits(unit.length, t.uSize)) continue;
    if (t.shape === 'unit') consider(t, []);
    else for (const p of partnersHere) if (fits(p.length, t.vSize)) consider(t, p);
  }
  return options;
}
