import type { EventTemplate } from '../types';
import { hasItem, hasWeapon, inZone, isHurt } from '../conditions';
import { AFTERNOON, ANY, DAY, NIGHT, NORMAL } from './common';

/** Signature moments that only happen in one arena. Ids use the usual categories. */
export const ARENA_ONLY_EVENTS: EventTemplate[] = [
  // --- Frozen Wastes ---
  {
    id: 'deaths.thin-ice', arenas: ['frozen'], modes: NORMAL, shape: 'unit', weight: 0.15, when: c => inZone(c, 'river'),
    effects: [{ kind: 'kill', who: 'A', cause: 'fell through the ice' }],
    text: '{A} {A#steps|step} onto a patch of thin ice, and the lake swallows {A.them} without a sound.',
  },
  {
    id: 'deaths.exposure', activities: ['night'], arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.15, tags: ['exposure'],
    when: c => isHurt(c.A) && !hasItem(c.A, 'sleepingBag'),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of exposure' }],
    text: '{A}, weak from {A.their} wounds, {A#lies|lie} down in the snow to rest and never gets up.',
  },
  {
    id: 'injury.shivering', activities: ['night'], arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.5, tags: ['exposure'],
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
    id: 'flavor.aurora', activities: ['night'], arenas: ['frozen'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 0.5,
    effects: [],
    text: '{U} {U#watches|watch} green light ripple across the sky, too cold to sleep.',
  },
  // --- Volcanic Island ---
  {
    id: 'deaths.steam-vent', arenas: ['volcanic'], modes: NORMAL, shape: 'unit', weight: 0.12, tags: ['exposure'],
    when: c => inZone(c, 'hills'),
    effects: [{ kind: 'kill', who: 'A', cause: 'scalded by a steam vent' }],
    text: '{A} {A#steps|step} too close to a vent on the slopes as it bursts, and the scalding steam is too much.',
  },
  {
    id: 'deaths.lava-crust', arenas: ['volcanic'], modes: NORMAL, shape: 'unit', weight: 0.08,
    when: c => inZone(c, 'hills'),
    effects: [{ kind: 'kill', who: 'A', cause: 'fell into lava' }],
    text: '{A} {A#breaks|break} through the thin crust of an old lava flow and {A#falls|fall} into the glowing rock beneath.',
  },
  {
    id: 'injury.steam-burn', arenas: ['volcanic'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4, tags: ['exposure'],
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} scalded by a sudden jet of steam from a crack in the ground.',
  },
  {
    id: 'injury.heatstroke', arenas: ['volcanic'], modes: NORMAL, times: AFTERNOON, shape: 'unit', weight: 0.4, tags: ['exposure'],
    when: c => inZone(c, 'meadow'),
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#collapses|collapse} from the heat on the black sand and {A#wakes|wake} up burned and dizzy.',
  },
  {
    id: 'survival.coconuts', arenas: ['volcanic'], modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: 0.8, tags: ['forage'],
    when: c => inZone(c, 'forest') || inZone(c, 'meadow'),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{U} {U#knocks|knock} down a cluster of coconuts and {U#feasts|feast} on them.',
  },
  {
    id: 'flavor.rumble', arenas: ['volcanic'], modes: NORMAL, shape: 'unit', uSize: ANY, weight: 0.6,
    effects: [],
    text: 'The volcano rumbles, and {U} {U#watches|watch} a plume of smoke rise from its crater.',
  },
  // --- Flooded City ---
  {
    id: 'deaths.rotten-floor', arenas: ['city'], modes: NORMAL, shape: 'unit', weight: 0.12,
    when: c => inZone(c, 'forest') || inZone(c, 'hills'),
    effects: [{ kind: 'kill', who: 'A', cause: 'fell through a rotten floor' }],
    text: '{A} {A#steps|step} onto a rotten floor, and it gives way beneath {A.them}.',
  },
  {
    id: 'items.scavenge-shop', arenas: ['city'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.6, tags: ['itemFind'],
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }],
    text: '{A} {A#scavenges|scavenge} {aItem} from an abandoned shop.',
  },
  {
    id: 'items.sports-store', arenas: ['city'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4, tags: ['itemFind'],
    when: c => !hasWeapon(c.A),
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }],
    text: '{A} {A#finds|find} {aItem} in the wreckage of a sporting goods store.',
  },
  {
    id: 'injury.broken-glass', arenas: ['city'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#cuts|cut} {A.their} hand badly on broken glass while climbing through a window.',
  },
  {
    id: 'flavor.ruins-night', arenas: ['city'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 0.5,
    effects: [],
    text: '{U} {U#listens|listen} to the ruins groan and drip in the dark.',
  },
];
