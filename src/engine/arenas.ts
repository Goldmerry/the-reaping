import type { ArenaId, HazardId } from './types';

export interface ArenaDef {
  id: ArenaId;
  name: string;
  /** Hazards that can strike at random here, in order, with pick weights. */
  hazards: { id: HazardId; weight: number }[];
}

export const ARENA_IDS: ArenaId[] = ['wilds', 'frozen', 'volcanic', 'city'];

export const ARENAS: Record<ArenaId, ArenaDef> = {
  wilds: {
    id: 'wilds', name: 'The Wilds',
    // Same order as today's RANDOM_HAZARDS: the default Games must pick identically.
    hazards: (['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze'] as HazardId[]).map(id => ({ id, weight: 1 })),
  },
  frozen: {
    id: 'frozen', name: 'Frozen Wastes',
    hazards: [
      { id: 'blizzard', weight: 1.5 }, { id: 'avalanche', weight: 1 }, { id: 'freeze', weight: 1.5 },
      { id: 'mutts', weight: 1 }, { id: 'fog', weight: 1 },
    ],
  },
  volcanic: {
    id: 'volcanic', name: 'Volcanic Island',
    hazards: [
      { id: 'eruption', weight: 1.5 }, { id: 'tsunami', weight: 1 }, { id: 'quake', weight: 1.5 },
      { id: 'wildfire', weight: 1.5 }, { id: 'fog', weight: 1 }, { id: 'mutts', weight: 1 },
    ],
  },
  city: {
    id: 'city', name: 'Flooded City',
    hazards: [
      { id: 'collapse', weight: 1.5 }, { id: 'surge', weight: 1 }, { id: 'mutts', weight: 1 },
      { id: 'fog', weight: 1 }, { id: 'wildfire', weight: 1 },
    ],
  },
};
