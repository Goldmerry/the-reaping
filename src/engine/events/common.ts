import type { HazardId, PhaseMode, TimeOfDay } from '../types';

export const NORMAL: PhaseMode[] = ['normal'];
export const OPENING: PhaseMode[] = ['opening'];
export const FEAST: PhaseMode[] = ['feast'];
export const ARENA: PhaseMode[] = ['arena'];
export const DAY: TimeOfDay[] = ['morning', 'afternoon'];
export const MORNING: TimeOfDay[] = ['morning'];
export const AFTERNOON: TimeOfDay[] = ['afternoon'];
export const NIGHT: TimeOfDay[] = ['night'];
/** Any unit: a solo tribute or an alliance of up to 6. */
export const ANY: [number, number] = [1, 6];
/** Alliances only. */
export const GROUP: [number, number] = [2, 6];
export const ALL_HAZARDS: HazardId[] = [
  'wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze', 'blizzard', 'avalanche', 'eruption', 'tsunami', 'collapse', 'surge', 'convergence',
];
