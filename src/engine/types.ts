import type { RngState } from './rng';

export type Gender = 'male' | 'female' | 'nonbinary';
export type ImageRef = { kind: 'data'; dataUrl: string } | { kind: 'url'; url: string };
export interface TributeSetup { name: string; gender: Gender; image: ImageRef | null }
export type ArenaId = 'wilds' | 'frozen' | 'volcanic' | 'city';
export type Pace = 'quick' | 'standard' | 'long';
export type HazardFrequency = 'never' | 'rare' | 'normal' | 'often' | 'chaos';
export type Deadliness = 'gentle' | 'normal' | 'brutal' | 'bloodbath';
export type AllianceRate = 'rare' | 'normal' | 'common';
export interface AdvancedSettings {
  hazardFrequency: HazardFrequency;
  deadliness: Deadliness;
  alliances: AllianceRate;
  feast: boolean;
  shrink: boolean;
  /** Hazards switched off, remembered separately for each arena. */
  disabledHazards: Partial<Record<ArenaId, HazardId[]>>;
}
/** What the setup screen chooses. Resolved into GameRules when the Games begin. */
export interface GameSettings { mode: 'simple' | 'advanced'; arena: ArenaId | 'random'; pace: Pace; advanced: AdvancedSettings }

/** tributes[district - 1][slot] */
export interface Setup { districtCount: number; perDistrict: number; tributes: TributeSetup[][]; settings: GameSettings }

/** The concrete rules a Games runs under. The engine reads only these, never GameSettings. */
export interface GameRules {
  arena: ArenaId;
  /** Hazards that can strike at random, in the arena's order, after disabling. */
  hazards: { id: HazardId; weight: number }[];
  hazardChance: number;
  killMultiplier: number;
  allianceMultiplier: number;
  /** Phases without a death before the arena shrinks. */
  stallPhases: number;
  feast: boolean;
  shrink: boolean;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'night';
export type PhaseMode = 'opening' | 'normal' | 'arena' | 'feast';
export type ZoneId = 'cornucopia' | 'forest' | 'river' | 'hills' | 'caves' | 'meadow';
export type WeaponId = 'knife' | 'spear' | 'bow' | 'axe' | 'trident' | 'slingshot';
export type SupplyId = 'food' | 'water' | 'medicine' | 'rope' | 'sleepingBag' | 'matches';
export type ItemId = WeaponId | SupplyId;
export type Health = 'healthy' | 'injured' | 'critical';
export type HazardId =
  | 'wildfire' | 'flood' | 'fog' | 'mutts' | 'quake' | 'freeze'
  | 'blizzard' | 'avalanche' | 'eruption' | 'tsunami' | 'collapse' | 'surge'
  | 'convergence';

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

export type ActionStep = 'solo' | 'approach' | 'clash' | 'aftermath';
export interface ActionRecord { templateId: string; text: string; participants: string[]; deaths: string[]; step: ActionStep }
export interface SectionRecord {
  kind: 'unit' | 'encounter';
  /** unit: the acting unit's members. encounter: side A (initiators). */
  sideA: string[];
  /** encounter only: side B. Empty for unit sections. */
  sideB: string[];
  /** Where the section ends (after any moves). Null for sections converted from v1 recordings. */
  zone: ZoneId | null;
  actions: ActionRecord[];
}

export interface PhaseRecord {
  day: number;
  time: TimeOfDay;
  mode: PhaseMode;
  hazard: HazardId | null;
  title: string;
  intro: string | null;
  sections: SectionRecord[];
  deaths: string[];
}

export interface GameState {
  version: 2;
  rng: RngState;
  rules: GameRules;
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

// ---- Event templates ----

export type RoleKey = 'A' | 'B' | 'C';
export type UnitKey = 'U' | 'V';
export type Ref = RoleKey | UnitKey;
export type ItemChoice = ItemId | 'randomWeapon' | 'randomSupply' | 'anyWeapon' | 'anyItem';

export type Effect =
  | { kind: 'kill'; who: Ref; by?: RoleKey; cause: string }
  | { kind: 'injure'; who: Ref; steps?: 1 | 2 }
  | { kind: 'heal'; who: Ref }
  | { kind: 'give'; who: RoleKey; item: ItemChoice }
  | { kind: 'take'; from: RoleKey; to: RoleKey | null; item: ItemChoice }
  | { kind: 'consume'; who: RoleKey; item: SupplyId }
  | { kind: 'eat'; who: Ref }
  | { kind: 'drink'; who: Ref }
  | { kind: 'move'; who: Ref | 'UV'; to?: ZoneId }
  | { kind: 'ally'; a: UnitKey; b: UnitKey }
  | { kind: 'leave'; who: RoleKey; reason: AllianceEnd }
  | { kind: 'disband'; who: UnitKey; reason: AllianceEnd }
  | { kind: 'grudge'; holder: Ref; against: RoleKey };

export interface Ctx {
  state: GameState;
  mode: PhaseMode;
  time: TimeOfDay;
  hazard: HazardId | null;
  U: Tribute[];
  V: Tribute[];
  A?: Tribute;
  B?: Tribute;
  C?: Tribute;
  /** Aftermath actions only: what the encounter's clash did. */
  clash?: ClashInfo;
  /** Living tributes at phase start. */
  alive: number;
}

/** selfStaged: a clash whose text sets its own scene, so no approach step may precede it. */
export type TemplateTag =
  | 'finalBreak' | 'betrayal' | 'formsAlliance' | 'sponsor' | 'revenge' | 'followUp' | 'selfStaged'
  /** Event-mix categories that arenas weight up or down. */
  | 'forage' | 'itemFind' | 'ambush' | 'exposure';

/**
 * Things a unit does at most once per turn. eat/drink/tend/sponsor come from effects and tags;
 * night: how the night is spent (sleeping, shivering, keeping watch), which also ends the turn;
 * camp: making camp somewhere; snares: setting or checking snares.
 */
export type Activity = 'eat' | 'drink' | 'tend' | 'sponsor' | 'night' | 'camp' | 'snares';

/** Summary of an encounter's clash, available to aftermath templates. */
/** `theft`: side A took something from side B (not a gift or trade). */
export interface ClashInfo { templateId: string; deaths: string[]; injured: string[]; allied: boolean; itemsMoved: boolean; theft: boolean }

export interface EventTemplate {
  id: string;
  modes: PhaseMode[];
  times?: TimeOfDay[];
  hazards?: HazardId[];
  shape: 'unit' | 'meet';
  uSize?: [number, number];
  vSize?: [number, number];
  roles?: { key: RoleKey; from: UnitKey }[];
  when?: (c: Ctx) => boolean;
  weight: number | ((c: Ctx) => number);
  effects: Effect[];
  text: string;
  tags?: TemplateTag[];
  /** Encounter steps: only used before (approach) or after (aftermath) a clash. */
  role?: 'approach' | 'aftermath';
  /**
   * What the action does, beyond what its effects already say (eating, drinking, tending a wound and
   * sponsor gifts are worked out from those). A turn does each activity at most once. See activities.ts.
   */
  activities?: Activity[];
  /** Only as the first action of a section ("wakes stiff and sore", "at first light"). */
  opensSection?: boolean;
  /** Takes up the whole turn ("too exhausted to do anything but sit"): only first, and nothing follows it. */
  wholeTurn?: boolean;
  /** Arena-only template. Absent: available in every arena. */
  arenas?: ArenaId[];
  /** This template's text in another arena, or null to switch it off there. Absent: use `text`. */
  arenaText?: Partial<Record<ArenaId, string | null>>;
}
