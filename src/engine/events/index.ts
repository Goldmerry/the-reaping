import type { EventTemplate } from '../types';
import { OPENING_EVENTS } from './opening';
import { FLAVOR_EVENTS } from './flavor';
import { SURVIVAL_EVENTS } from './survival';
import { ITEM_EVENTS } from './items';
import { INJURY_EVENTS } from './injury';
import { SPONSOR_EVENTS } from './sponsor';
import { FEAST_EVENTS } from './feast';

export const ALL_TEMPLATES: readonly EventTemplate[] = [
  ...OPENING_EVENTS,
  ...FLAVOR_EVENTS,
  ...SURVIVAL_EVENTS,
  ...ITEM_EVENTS,
  ...INJURY_EVENTS,
  ...SPONSOR_EVENTS,
  ...FEAST_EVENTS,
];
