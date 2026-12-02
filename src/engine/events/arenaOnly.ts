import type { EventTemplate } from '../types';
import { hasItem, inZone, isHurt } from '../conditions';
import { ANY, DAY, NIGHT, NORMAL } from './common';

/** Signature moments that only happen in one arena. Ids use the usual categories. */
export const ARENA_ONLY_EVENTS: EventTemplate[] = [
  // --- Frozen Wastes ---
  {
    id: 'deaths.thin-ice', arenas: ['frozen'], modes: NORMAL, shape: 'unit', weight: 0.15, when: c => inZone(c, 'river'),
    effects: [{ kind: 'kill', who: 'A', cause: 'fell through the ice' }],
    text: '{A} {A#steps|step} onto a patch of thin ice, and the lake swallows {A.them} without a sound.',
  },
  {
    id: 'deaths.exposure', arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.15, tags: ['exposure'],
    when: c => isHurt(c.A) && !hasItem(c.A, 'sleepingBag'),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of exposure' }],
    text: '{A}, weak from {A.their} wounds, {A#lies|lie} down in the snow to rest and never gets up.',
  },
  {
    id: 'injury.shivering', arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.5, tags: ['exposure'],
    when: c => !hasItem(c.A, 'sleepingBag') && !hasItem(c.A, 'matches'),
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#spends|spend} the night shivering without a fire, and the cold seeps deep into {A.their} bones.',
  },
  {
    id: 'injury.snow-blind', arenas: ['frozen'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.3, tags: ['exposure'],
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#stares|stare} across the glare of the snowfield for too long and {A#goes|go} half snow-blind.',
  },
  {
    id: 'survival.snow-hare', arenas: ['frozen'], modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: 0.8,
    when: c => inZone(c, 'meadow'),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{U} {U#snares|snare} a white hare on the snowfield and {U#eats|eat} well for once.',
  },
  {
    id: 'flavor.aurora', arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 0.5,
    effects: [],
    text: '{U} {U#watches|watch} green light ripple across the sky, too cold to sleep.',
  },
];
