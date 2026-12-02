import type { EventTemplate } from '../types';
import { OPENING_EVENTS } from './opening';
import { FLAVOR_EVENTS } from './flavor';
import { SURVIVAL_EVENTS } from './survival';
import { ITEM_EVENTS } from './items';
import { INJURY_EVENTS } from './injury';
import { SPONSOR_EVENTS } from './sponsor';
import { FEAST_EVENTS } from './feast';
import { SOCIAL_EVENTS } from './social';
import { COMBAT_EVENTS } from './combat';
import { DEATH_EVENTS } from './deaths';
import { FINAL_EVENTS } from './final';
import { ARENA_EVENTS } from './arena';
import { APPROACH_EVENTS } from './approach';
import { AFTERMATH_EVENTS } from './aftermath';
import { FOLLOW_UP_EVENTS } from './followup';
import { ARENA_ONLY_EVENTS } from './arenaOnly';
import { withArenaText } from './arenaText';

export const ALL_TEMPLATES: readonly EventTemplate[] = withArenaText([
  ...OPENING_EVENTS,
  ...FLAVOR_EVENTS,
  ...SURVIVAL_EVENTS,
  ...ITEM_EVENTS,
  ...INJURY_EVENTS,
  ...SPONSOR_EVENTS,
  ...FEAST_EVENTS,
  ...SOCIAL_EVENTS,
  ...COMBAT_EVENTS,
  ...DEATH_EVENTS,
  ...FINAL_EVENTS,
  ...ARENA_EVENTS,
  ...APPROACH_EVENTS,
  ...AFTERMATH_EVENTS,
  ...FOLLOW_UP_EVENTS,
  ...ARENA_ONLY_EVENTS,
]);
