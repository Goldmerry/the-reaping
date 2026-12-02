import type { HazardId, ItemId, SupplyId, WeaponId, ZoneId } from './types';

export const ZONES: Record<ZoneId, { name: string }> = {
  cornucopia: { name: 'the Cornucopia' },
  forest: { name: 'the forest' },
  river: { name: 'the river' },
  hills: { name: 'the hills' },
  caves: { name: 'the caves' },
  meadow: { name: 'the meadow' },
};
export const ZONE_IDS = Object.keys(ZONES) as ZoneId[];

export const ITEMS: Record<ItemId, { name: string; kind: 'weapon' | 'supply' }> = {
  knife: { name: 'knife', kind: 'weapon' },
  spear: { name: 'spear', kind: 'weapon' },
  bow: { name: 'bow', kind: 'weapon' },
  axe: { name: 'axe', kind: 'weapon' },
  trident: { name: 'trident', kind: 'weapon' },
  slingshot: { name: 'slingshot', kind: 'weapon' },
  food: { name: 'bundle of food', kind: 'supply' },
  water: { name: 'flask of water', kind: 'supply' },
  medicine: { name: 'medical kit', kind: 'supply' },
  rope: { name: 'coil of rope', kind: 'supply' },
  sleepingBag: { name: 'sleeping bag', kind: 'supply' },
  matches: { name: 'box of matches', kind: 'supply' },
};
export const WEAPONS: WeaponId[] = ['knife', 'spear', 'bow', 'axe', 'trident', 'slingshot'];
export const SUPPLIES: SupplyId[] = ['food', 'water', 'medicine', 'rope', 'sleepingBag', 'matches'];

export const HAZARDS: Record<HazardId, { name: string; intro: string; moveAllTo: ZoneId | null }> = {
  wildfire: { name: 'Wildfire', intro: 'A wall of flame tears through the arena, driven by an unnatural wind.', moveAllTo: null },
  flood: { name: 'Flash Flood', intro: 'The river bursts its banks and water surges across the lowlands. Everyone scrambles for the hills.', moveAllTo: 'hills' },
  fog: { name: 'Poison Fog', intro: 'A thick, stinging fog rolls in, swallowing everything it touches.', moveAllTo: null },
  mutts: { name: 'Mutations', intro: 'Packs of engineered beasts are released into the arena.', moveAllTo: null },
  quake: { name: 'Earthquake', intro: 'The ground heaves and splits as the arena shakes violently.', moveAllTo: null },
  freeze: { name: 'Deep Freeze', intro: 'The temperature plunges far below freezing without warning.', moveAllTo: null },
  blizzard: { name: 'Blizzard', intro: 'A howling blizzard sweeps down over the arena, burying everything in driving snow.', moveAllTo: null },
  avalanche: { name: 'Avalanche', intro: 'A deep boom echoes off the ridges, and a wall of snow comes thundering down the slopes.', moveAllTo: null },
  eruption: { name: 'Eruption', intro: 'The volcano erupts with a roar, raining burning rock and driving every tribute down to the beach.', moveAllTo: 'meadow' },
  tsunami: { name: 'Tsunami', intro: 'The sea draws back from the shore, then returns as a towering wave. Everyone runs for the slopes.', moveAllTo: 'hills' },
  collapse: { name: 'Building Collapse', intro: 'With a groan of twisting steel, the ruined towers begin to come down one after another.', moveAllTo: null },
  surge: { name: 'Storm Surge', intro: 'A storm drives the sea into the city, and the water rises street by street. Everyone climbs for the rooftops.', moveAllTo: 'hills' },
  convergence: { name: 'The Arena Shrinks', intro: 'Walls of force sweep inward from the edges of the arena, herding every surviving tribute toward the Cornucopia.', moveAllTo: 'cornucopia' },
};
export const FEAST_INTRO_WILDS =
  'The Gamemakers announce a feast at the Cornucopia: a table piled with supplies for any tribute bold enough to claim them.';
/** The Wilds' hazard pool (today's six), in pick order. */
export const RANDOM_HAZARDS: HazardId[] = ['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze'];
