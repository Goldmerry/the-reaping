import type { RngState } from './rng';

export type Gender = 'male' | 'female' | 'nonbinary';
export type ImageRef = { kind: 'data'; dataUrl: string } | { kind: 'url'; url: string };
export interface TributeSetup { name: string; gender: Gender; image: ImageRef | null }
/** tributes[district - 1][slot] */
export interface Setup { districtCount: number; perDistrict: number; tributes: TributeSetup[][] }

export type TimeOfDay = 'morning' | 'afternoon' | 'night';
export type PhaseMode = 'opening' | 'normal' | 'arena' | 'feast';
export type ZoneId = 'cornucopia' | 'forest' | 'river' | 'hills' | 'caves' | 'meadow';
export type WeaponId = 'knife' | 'spear' | 'bow' | 'axe' | 'trident' | 'slingshot';
export type SupplyId = 'food' | 'water' | 'medicine' | 'rope' | 'sleepingBag' | 'matches';
export type ItemId = WeaponId | SupplyId;
export type Health = 'healthy' | 'injured' | 'critical';
export type HazardId = 'wildfire' | 'flood' | 'fog' | 'mutts' | 'quake' | 'freeze' | 'convergence';

export interface DeathInfo { day: number; time: TimeOfDay; cause: string; killerId: string | null; phaseIndex: number }

export interface Tribute {
  id: string;
  name: string;
  gender: Gender;
  district: number;
  image: ImageRef | null;
  alive: boolean;
  death: DeathInfo | null;
  health: Health;
  hunger: number;
  thirst: number;
  inventory: ItemId[];
  zone: ZoneId;
  allianceId: string | null;
  grudges: string[];
  kills: string[];
}

export type AllianceEnd = 'split' | 'quarrel' | 'betrayal' | 'death' | 'final';
export interface Alliance {
  id: string;
  members: string[];
  everMembers: string[];
  formedDay: number;
  formedTime: TimeOfDay;
  ended: { day: number; time: TimeOfDay; reason: AllianceEnd } | null;
}

export interface EventRecord { templateId: string; text: string; participants: string[]; deaths: string[] }

export interface PhaseRecord {
  day: number;
  time: TimeOfDay;
  mode: PhaseMode;
  hazard: HazardId | null;
  title: string;
  intro: string | null;
  events: EventRecord[];
  deaths: string[];
}

export interface GameState {
  version: 1;
  rng: RngState;
  /** The NEXT phase to resolve. */
  day: number;
  time: TimeOfDay;
  totalTributes: number;
  tributes: Tribute[];
  alliances: Alliance[];
  log: PhaseRecord[];
  phasesSinceDeath: number;
  lastMode: PhaseMode | null;
  lastHazard: HazardId | null;
  feastHeld: boolean;
  convergenceBoost: number;
  nextAllianceSeq: number;
  over: boolean;
  victorId: string | null;
}
