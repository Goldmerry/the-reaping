import type { Ctx, ItemId, Tribute, UnitKey } from './types';
import { ITEMS } from './catalog';

export const hasWeapon = (t: Tribute | undefined) => !!t && t.inventory.some(i => ITEMS[i].kind === 'weapon');
export const hasItem = (t: Tribute | undefined, id: ItemId) => !!t && t.inventory.includes(id);
export const hasAnyItem = (t: Tribute | undefined) => !!t && t.inventory.length > 0;
export const isHurt = (t: Tribute | undefined) => !!t && t.health !== 'healthy';
export const isCritical = (t: Tribute | undefined) => !!t && t.health === 'critical';
export const isHungry = (t: Tribute | undefined) => !!t && t.hunger >= 6;
export const isStarving = (t: Tribute | undefined) => !!t && t.hunger >= 12;
export const isThirsty = (t: Tribute | undefined) => !!t && t.thirst >= 4;
export const isParched = (t: Tribute | undefined) => !!t && t.thirst >= 9;
export const sameDistrict = (a: Tribute | undefined, b: Tribute | undefined) => !!a && !!b && a.district === b.district;
export const holdsGrudge = (a: Tribute | undefined, b: Tribute | undefined) => !!a && !!b && a.grudges.includes(b.id);
export const allianceSize = (c: Ctx, k: UnitKey) => c[k].length;
/** 0 at the start of the Games, approaching 1 as tributes fall. */
export const endgameFactor = (c: Ctx) => 1 - c.alive / c.state.totalTributes;
/** True if any member of the unit matches. */
export const anyIn = (ts: Tribute[], f: (t: Tribute) => boolean) => ts.some(f);
export const inZone = (c: Ctx, zone: Tribute['zone']) => c.U[0]?.zone === zone;
/** Whether merging U and V stays within the alliance cap and doesn't join two existing alliances. */
export const canAlly = (c: Ctx) =>
  c.U.length + c.V.length <= 6 && !(c.U.some(t => t.allianceId) && c.V.some(t => t.allianceId));
/** True if someone who was ever in an alliance with `t` has died. */
export const lostAlly = (c: Ctx, t: Tribute) =>
  c.state.alliances.some(a => a.everMembers.includes(t.id) &&
    a.everMembers.some(id => id !== t.id && c.state.tributes.find(x => x.id === id)?.alive === false));
