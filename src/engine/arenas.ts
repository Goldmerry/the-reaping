import type { ArenaId, EventTemplate, HazardId, TemplateTag, ZoneId } from './types';
import { FEAST_INTRO_WILDS, HAZARDS } from './catalog';
import { FROZEN_CAUSES } from './events/arenaText/frozen';
import { VOLCANIC_CAUSES } from './events/arenaText/volcanic';
import { CITY_CAUSES } from './events/arenaText/city';

export interface ArenaDef {
  id: ArenaId;
  name: string;
  /** One line for the setup screen. */
  blurb: string;
  /** Display names per zone role. Zone IDs never change; only these names do. */
  zones: Record<ZoneId, string>;
  /** Hazards that can strike at random here, in order, with pick weights. */
  hazards: { id: HazardId; weight: number }[];
  /** Existing hazards renamed for this arena (same mechanics). */
  skins: Partial<Record<HazardId, { name: string; intro: string }>>;
  openingIntro: string;
  feastIntro: string;
  convergenceIntro: string;
  /** Default kill cause → this arena's wording (causes show on the Fallen and Stats screens). */
  causes: Record<string, string>;
  /** Event-mix nudges: weight multipliers per template tag. */
  tagWeights: Partial<Record<TemplateTag, number>>;
  /** Terrain words that must never appear in this arena's text. Null: anything goes (The Wilds). */
  forbidden: RegExp | null;
}

export const ARENA_IDS: ArenaId[] = ['wilds', 'frozen', 'volcanic', 'city'];

export const ARENAS: Record<ArenaId, ArenaDef> = {
  wilds: {
    id: 'wilds', name: 'The Wilds',
    blurb: 'Forest, river, hills and caves: the classic arena.',
    zones: {
      cornucopia: 'the Cornucopia', forest: 'the forest', river: 'the river',
      hills: 'the hills', caves: 'the caves', meadow: 'the meadow',
    },
    // Same order as RANDOM_HAZARDS: the default Games must pick identically to v1.0.0.
    hazards: (['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze'] as HazardId[]).map(id => ({ id, weight: 1 })),
    skins: {},
    openingIntro: 'The tributes rise into a wide green arena of forest, river and hills, with the golden Cornucopia gleaming in the middle.',
    feastIntro: FEAST_INTRO_WILDS,
    convergenceIntro: HAZARDS.convergence.intro,
    causes: {},
    tagWeights: {},
    forbidden: null,
  },
  frozen: {
    id: 'frozen', name: 'Frozen Wastes',
    blurb: 'A silent waste of snow and ice, where the cold kills too.',
    zones: {
      cornucopia: 'the Cornucopia', forest: 'the pine woods', river: 'the frozen lake',
      hills: 'the ice ridges', caves: 'the ice caves', meadow: 'the snowfield',
    },
    hazards: [
      { id: 'blizzard', weight: 1.5 }, { id: 'avalanche', weight: 1 }, { id: 'freeze', weight: 1.5 },
      { id: 'mutts', weight: 1 }, { id: 'fog', weight: 1 },
    ],
    skins: {
      mutts: { name: 'White Wolves', intro: 'A long howl rolls across the snow. Packs of huge white wolves, bred by the Gamemakers, are on the hunt.' },
      fog: { name: 'Whiteout', intro: 'The wind lifts the snow into a blinding whiteout. Nobody can see more than an arm\'s length ahead.' },
    },
    openingIntro: 'The tributes rise into a blinding white wasteland. Wind scours the snowfield, and the Cornucopia glitters with frost.',
    feastIntro: 'The Gamemakers announce a feast at the Cornucopia: a table of hot food, furs and supplies for any tribute bold enough to cross the snow for them.',
    convergenceIntro: 'A wall of freezing wind sweeps in from the edges of the arena, driving every surviving tribute toward the Cornucopia.',
    causes: FROZEN_CAUSES,
    tagWeights: { forage: 0.5, exposure: 2 },
    forbidden: /\b(trees?|forest|river|stream|meadow|hills?|grass|moss|nuts|berries|jungle|lava|beach|rooftops?|streets?|leaves|leafy|(thorn)?bush(es)?|branch(es)?|mud(dy)?|undergrowth|thicket|rain|shallows|dirt|fog|mutts?|snakes?|herbs|rabbits?|heat|clearings?)\b/i,
  },
  volcanic: {
    id: 'volcanic', name: 'Volcanic Island',
    blurb: 'A hot, unstable island under a smoking volcano.',
    zones: {
      cornucopia: 'the Cornucopia', forest: 'the jungle', river: 'the springs',
      hills: "the volcano's slopes", caves: 'the lava tubes', meadow: 'the black-sand beach',
    },
    hazards: [
      { id: 'eruption', weight: 1.5 }, { id: 'tsunami', weight: 1 }, { id: 'quake', weight: 1.5 },
      { id: 'wildfire', weight: 1.5 }, { id: 'fog', weight: 1 }, { id: 'mutts', weight: 1 },
    ],
    skins: {
      fog: { name: 'Ash Cloud', intro: 'The volcano belches a choking cloud of ash that settles over the island like a shroud.' },
    },
    openingIntro: 'The tributes rise onto a black-sand island. Jungle climbs toward a smoking volcano, and the ground is warm underfoot.',
    feastIntro: 'The Gamemakers announce a feast at the Cornucopia: a table piled with supplies, cooling in the shadow of the volcano, for any tribute bold enough to claim them.',
    convergenceIntro: 'Tongues of glowing lava spill from the volcano and creep inward, herding every surviving tribute toward the Cornucopia.',
    causes: VOLCANIC_CAUSES,
    tagWeights: { exposure: 1.5 },
    forbidden: /\b(snow|ice|icy|frozen|frost|river|stream|meadow|hills?|forest|streets?|rooftops?|fog)\b/i,
  },
  city: {
    id: 'city', name: 'Flooded City',
    blurb: 'The drowned ruins of an old city, full of salvage and ambushes.',
    zones: {
      cornucopia: 'the Cornucopia', forest: 'the overgrown ruins', river: 'the flooded streets',
      hills: 'the rooftops', caves: 'the subway tunnels', meadow: 'the plaza',
    },
    hazards: [
      { id: 'collapse', weight: 1.5 }, { id: 'surge', weight: 1 }, { id: 'mutts', weight: 1 },
      { id: 'fog', weight: 1 }, { id: 'wildfire', weight: 1 },
    ],
    skins: {
      mutts: { name: 'Rat Swarms', intro: 'A chittering tide pours out of the drains: swarms of engineered rats, hungry and fearless.' },
      fog: { name: 'Toxic Smog', intro: 'A yellow, stinking smog seeps up from the sewers and rolls through the streets.' },
    },
    openingIntro: 'The tributes rise into the drowned ruins of an old city. Water laps at broken towers, and the Cornucopia sits in a cracked plaza.',
    feastIntro: 'The Gamemakers announce a feast at the Cornucopia: a table piled with supplies in the middle of the plaza, for any tribute bold enough to claim them.',
    convergenceIntro: 'Walls of force sweep in from the edges of the city, herding every surviving tribute toward the plaza and the Cornucopia.',
    causes: CITY_CAUSES,
    tagWeights: { itemFind: 1.5, ambush: 1.5 },
    forbidden: /\b(forest|river|stream|meadow|hills?|caves?|snow|jungle|lava|beach|fog|mutts?|howl\w*|beasts?|prowl\w*|cliffs?|clearings?)\b/i,
  },
};

export function zoneName(arena: ArenaId, z: ZoneId): string {
  return ARENAS[arena].zones[z];
}

export function hazardName(arena: ArenaId, h: HazardId): string {
  return ARENAS[arena].skins[h]?.name ?? HAZARDS[h].name;
}

export function hazardIntro(arena: ArenaId, h: HazardId): string {
  if (h === 'convergence') return ARENAS[arena].convergenceIntro;
  return ARENAS[arena].skins[h]?.intro ?? HAZARDS[h].intro;
}

/** Whether a template can happen in this arena at all. */
export function availableIn(t: EventTemplate, arena: ArenaId): boolean {
  if (t.arenas && !t.arenas.includes(arena)) return false;
  return t.arenaText?.[arena] !== null;
}

/** The template's text as written for this arena. */
export function templateText(t: EventTemplate, arena: ArenaId): string {
  return t.arenaText?.[arena] ?? t.text;
}

export function causeFor(arena: ArenaId, cause: string): string {
  return ARENAS[arena].causes[cause] ?? cause;
}
