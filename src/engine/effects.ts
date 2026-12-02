import { causeFor, zoneName } from './arenas';
import type { Rng } from './rng';
import type {
  AllianceEnd, EventTemplate, GameState, ItemChoice, ItemId, Ref, RoleKey, SupplyId, Tribute, ZoneId,
} from './types';
import { ITEMS, SUPPLIES, WEAPONS, ZONE_IDS } from './catalog';

export const MAX_ALLIANCE = 6;

export interface Binding { U: string[]; V: string[]; roles: Partial<Record<RoleKey, string>> }

export type ResolvedEffect =
  | { kind: 'kill'; ids: string[]; by: string | null; cause: string }
  | { kind: 'injure'; ids: string[]; steps: 1 | 2 }
  | { kind: 'heal'; ids: string[] }
  | { kind: 'give'; id: string; item: ItemId }
  | { kind: 'take'; from: string; to: string | null; item: ItemId }
  | { kind: 'consume'; id: string; item: SupplyId }
  | { kind: 'eat'; ids: string[] }
  | { kind: 'drink'; ids: string[] }
  | { kind: 'move'; ids: string[]; to: ZoneId }
  | { kind: 'ally'; a: string[]; b: string[] }
  | { kind: 'leave'; id: string; reason: AllianceEnd }
  | { kind: 'disband'; ids: string[]; reason: AllianceEnd }
  | { kind: 'grudge'; holders: string[]; against: string };

export interface Planned { effects: ResolvedEffect[]; vars: Record<string, string>; deaths: string[] }

function tribute(state: GameState, id: string): Tribute {
  const t = state.tributes.find(x => x.id === id);
  if (!t) throw new Error(`Unknown tribute ${id}`);
  return t;
}

function role(b: Binding, key: RoleKey): string {
  const id = b.roles[key];
  if (!id) throw new Error(`Role ${key} is not bound`);
  return id;
}

function refIds(b: Binding, ref: Ref): string[] {
  if (ref === 'U') return [...b.U];
  if (ref === 'V') return [...b.V];
  return [role(b, ref)];
}

function setItemVars(vars: Record<string, string>, item: ItemId): void {
  const name = ITEMS[item].name;
  vars.item = name;
  vars.aItem = `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
}

function chooseOwned(rng: Rng, owner: Tribute, choice: ItemChoice): ItemId {
  let pool: ItemId[];
  if (choice === 'anyWeapon') pool = owner.inventory.filter(i => ITEMS[i].kind === 'weapon');
  else if (choice === 'anyItem') pool = [...owner.inventory];
  else if (choice === 'randomWeapon' || choice === 'randomSupply') throw new Error(`'${choice}' cannot be taken`);
  else pool = owner.inventory.includes(choice) ? [choice] : [];
  if (pool.length === 0) throw new Error(`${owner.name} has no ${choice} to take`);
  return rng.pick(pool);
}

function chooseNew(rng: Rng, choice: ItemChoice): ItemId {
  if (choice === 'randomWeapon') return rng.pick(WEAPONS);
  if (choice === 'randomSupply') return rng.pick(SUPPLIES);
  if (choice === 'anyWeapon' || choice === 'anyItem') throw new Error(`'${choice}' cannot be given`);
  return choice;
}

/** Resolves every random choice up front so text can be rendered before state changes. */
export function planEffects(state: GameState, t: EventTemplate, b: Binding, rng: Rng): Planned {
  const effects: ResolvedEffect[] = [];
  const vars: Record<string, string> = {};
  const deaths: string[] = [];
  for (const e of t.effects) {
    switch (e.kind) {
      case 'kill': {
        const ids = refIds(b, e.who);
        for (const id of ids) if (!deaths.includes(id)) deaths.push(id);
        effects.push({ kind: 'kill', ids, by: e.by ? role(b, e.by) : null, cause: causeFor(state.rules.arena, e.cause) });
        break;
      }
      case 'injure': effects.push({ kind: 'injure', ids: refIds(b, e.who), steps: e.steps ?? 1 }); break;
      case 'heal': effects.push({ kind: 'heal', ids: refIds(b, e.who) }); break;
      case 'give': {
        const item = chooseNew(rng, e.item);
        setItemVars(vars, item);
        effects.push({ kind: 'give', id: role(b, e.who), item });
        break;
      }
      case 'take': {
        const from = role(b, e.from);
        const item = chooseOwned(rng, tribute(state, from), e.item);
        setItemVars(vars, item);
        effects.push({ kind: 'take', from, to: e.to ? role(b, e.to) : null, item });
        break;
      }
      case 'consume': {
        const id = role(b, e.who);
        if (!tribute(state, id).inventory.includes(e.item)) throw new Error(`${id} has no ${e.item} to consume`);
        effects.push({ kind: 'consume', id, item: e.item });
        break;
      }
      case 'eat': effects.push({ kind: 'eat', ids: refIds(b, e.who) }); break;
      case 'drink': effects.push({ kind: 'drink', ids: refIds(b, e.who) }); break;
      case 'move': {
        const ids = e.who === 'UV' ? [...b.U, ...b.V] : refIds(b, e.who);
        const from = tribute(state, ids[0] as string).zone;
        const to = e.to ?? rng.pick(ZONE_IDS.filter(z => z !== from));
        vars.zone = zoneName(state.rules.arena, to);
        effects.push({ kind: 'move', ids, to });
        break;
      }
      case 'ally': effects.push({ kind: 'ally', a: refIds(b, e.a), b: refIds(b, e.b) }); break;
      case 'leave': effects.push({ kind: 'leave', id: role(b, e.who), reason: e.reason }); break;
      case 'disband': effects.push({ kind: 'disband', ids: refIds(b, e.who), reason: e.reason }); break;
      case 'grudge': effects.push({ kind: 'grudge', holders: refIds(b, e.holder), against: role(b, e.against) }); break;
    }
  }
  return { effects, vars, deaths };
}

function endAlliance(state: GameState, allianceId: string, reason: AllianceEnd): void {
  const a = state.alliances.find(x => x.id === allianceId);
  if (!a || a.ended) return;
  a.ended = { day: state.day, time: state.time, reason };
  for (const id of a.members) tribute(state, id).allianceId = null;
}

/** Removes a member; ends the alliance with `reason` if fewer than 2 remain. */
function removeMember(state: GameState, t: Tribute, reason: AllianceEnd): void {
  if (!t.allianceId) return;
  const a = state.alliances.find(x => x.id === t.allianceId);
  t.allianceId = null;
  if (!a) return;
  a.members = a.members.filter(m => m !== t.id);
  if (a.members.length < 2) endAlliance(state, a.id, reason);
}

function addGrudge(t: Tribute, against: string): void {
  if (t.id !== against && !t.grudges.includes(against)) t.grudges.push(against);
}

function kill(state: GameState, victim: Tribute, killerId: string | null, cause: string, phaseIndex: number): void {
  if (!victim.alive) return;
  victim.alive = false;
  victim.death = { day: state.day, time: state.time, cause, killerId, phaseIndex };
  const killer = killerId ? tribute(state, killerId) : null;
  if (killer) killer.kills.push(victim.id);
  if (victim.allianceId) {
    const a = state.alliances.find(x => x.id === victim.allianceId);
    const betrayal = !!killer && killer.allianceId === victim.allianceId;
    if (a && killer) for (const m of a.members) if (m !== victim.id && m !== killer.id) addGrudge(tribute(state, m), killer.id);
    if (betrayal && killer) removeMember(state, killer, 'betrayal');
    removeMember(state, victim, betrayal ? 'betrayal' : 'death');
  }
}

export function applyEffects(state: GameState, planned: Planned, phaseIndex: number): void {
  for (const e of planned.effects) {
    switch (e.kind) {
      case 'kill':
        for (const id of e.ids) kill(state, tribute(state, id), e.by, e.cause, phaseIndex);
        break;
      case 'injure':
        for (const id of e.ids) {
          const t = tribute(state, id);
          if (!t.alive) continue;
          const level = Math.min(2, (t.health === 'healthy' ? 0 : t.health === 'injured' ? 1 : 2) + e.steps);
          t.health = level === 1 ? 'injured' : 'critical';
        }
        break;
      case 'heal':
        for (const id of e.ids) tribute(state, id).health = 'healthy';
        break;
      case 'give':
        tribute(state, e.id).inventory.push(e.item);
        break;
      case 'take': {
        const from = tribute(state, e.from);
        const idx = from.inventory.indexOf(e.item);
        if (idx < 0) throw new Error(`${from.name} no longer has ${e.item}`);
        from.inventory.splice(idx, 1);
        if (e.to) tribute(state, e.to).inventory.push(e.item);
        break;
      }
      case 'consume': {
        const t = tribute(state, e.id);
        const idx = t.inventory.indexOf(e.item);
        if (idx < 0) throw new Error(`${t.name} no longer has ${e.item}`);
        t.inventory.splice(idx, 1);
        if (e.item === 'food') t.hunger = 0;
        if (e.item === 'water') t.thirst = 0;
        break;
      }
      case 'eat':
        for (const id of e.ids) tribute(state, id).hunger = 0;
        break;
      case 'drink':
        for (const id of e.ids) tribute(state, id).thirst = 0;
        break;
      case 'move':
        for (const id of e.ids) { const t = tribute(state, id); if (t.alive) t.zone = e.to; }
        break;
      case 'ally': {
        const sides = [e.a, e.b].map(ids => ids.map(id => tribute(state, id)).filter(t => t.alive));
        const all = sides.flat();
        const existing = [...new Set(all.map(t => t.allianceId).filter((x): x is string => !!x))];
        if (existing.length > 1) throw new Error('Cannot merge two existing alliances');
        if (all.length > MAX_ALLIANCE) throw new Error(`Alliance would exceed ${MAX_ALLIANCE} members`);
        let a = existing[0] ? state.alliances.find(x => x.id === existing[0]) : undefined;
        if (!a) {
          a = { id: `a${state.nextAllianceSeq++}`, members: [], everMembers: [], formedDay: state.day, formedTime: state.time, ended: null };
          state.alliances.push(a);
        }
        for (const t of all) {
          if (!a.members.includes(t.id)) a.members.push(t.id);
          if (!a.everMembers.includes(t.id)) a.everMembers.push(t.id);
          t.allianceId = a.id;
        }
        const zone = sides[0]?.[0]?.zone;
        if (zone) for (const t of all) t.zone = zone;
        break;
      }
      case 'leave':
        removeMember(state, tribute(state, e.id), e.reason);
        break;
      case 'disband': {
        const ids = new Set(e.ids.map(id => tribute(state, id).allianceId).filter((x): x is string => !!x));
        for (const id of ids) endAlliance(state, id, e.reason);
        break;
      }
      case 'grudge':
        for (const h of e.holders) addGrudge(tribute(state, h), e.against);
        break;
    }
  }
}
