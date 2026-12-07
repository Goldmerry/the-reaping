import type { EventTemplate } from '../types';
import { hasItem, inZone, isCritical, isHungry, isHurt, isParched, isStarving } from '../conditions';
import { GROUP, NIGHT, NORMAL } from './common';

export const DEATH_EVENTS: EventTemplate[] = [
  // --- Wounds, hunger, thirst ---
  {
    id: 'deaths.wounds', modes: NORMAL, shape: 'unit', weight: 1.5, when: c => isCritical(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'succumbed to wounds' }],
    text: '{A} {A#succumbs|succumb} to {A.their} wounds.',
  },
  {
    id: 'deaths.fever', modes: NORMAL, times: NIGHT, shape: 'unit', weight: 1, when: c => isCritical(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of infection' }],
    text: 'The infection wins. {A} dies alone in the night.',
  },
  {
    id: 'deaths.starvation', modes: NORMAL, shape: 'unit', weight: 3, when: c => isStarving(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'starved' }],
    text: '{A} {A#is|are} too weak from hunger to go on, and slips away quietly.',
  },
  {
    id: 'deaths.dehydration', modes: NORMAL, shape: 'unit', weight: 1.5, when: c => isParched(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of thirst' }],
    text: '{A} {A#collapses|collapse} from thirst and never wakes up.',
  },
  {
    id: 'deaths.cold', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.3,
    when: c => isHurt(c.A) && !hasItem(c.A, 'sleepingBag'),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of exposure' }],
    text: 'Wounded and without shelter, {A} dies of cold in the night.',
  },
  {
    id: 'deaths.group-wounds', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 1.5,
    when: c => isCritical(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'succumbed to wounds' }],
    text: 'Despite everything the group tries, {A} dies of {A.their} wounds.',
  },
  {
    id: 'deaths.group-starvation', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 3,
    when: c => isStarving(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'starved' }],
    text: 'There is nothing left to eat. {A} is the first of the group to starve.',
  },
  {
    id: 'deaths.group-thirst', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 1.5,
    when: c => isParched(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'died of thirst' }],
    text: 'The group searches desperately for water, but {A} doesn\'t last long enough to drink.',
  },
  // --- Accidents and the arena ---
  {
    id: 'deaths.berries', modes: NORMAL, shape: 'unit', weight: 0.25, when: c => isHungry(c.A),
    effects: [{ kind: 'kill', who: 'A', cause: 'ate poisonous berries' }],
    text: 'Starving, {A} eats a handful of unfamiliar berries. They are poisonous.',
  },
  {
    id: 'deaths.current', modes: NORMAL, shape: 'unit', weight: 0.12, when: c => inZone(c, 'river'),
    effects: [{ kind: 'kill', who: 'A', cause: 'drowned' }],
    text: '{A} {A#misjudges|misjudge} the river crossing and is swept away by the current.',
  },
  {
    id: 'deaths.cliff', modes: NORMAL, shape: 'unit', weight: 0.12, when: c => inZone(c, 'hills'),
    effects: [{ kind: 'kill', who: 'A', cause: 'fell from a cliff' }],
    text: '{A} {A#loses|lose} {A.their} footing on a crumbling ledge and falls.',
  },
  {
    id: 'deaths.cave-in', modes: NORMAL, shape: 'unit', weight: 0.1, when: c => inZone(c, 'caves'),
    effects: [{ kind: 'kill', who: 'A', cause: 'crushed in a cave-in' }],
    text: 'A section of cave ceiling gives way on top of {A}.',
  },
  {
    id: 'deaths.mire', modes: NORMAL, shape: 'unit', weight: 0.1, when: c => inZone(c, 'meadow'),
    effects: [{ kind: 'kill', who: 'A', cause: 'swallowed by a mire' }],
    text: '{A} {A#wanders|wander} into a hidden mire at the edge of the meadow and cannot pull {A.themself} free.',
  },
  {
    id: 'deaths.snake', modes: NORMAL, shape: 'unit', weight: 0.06,
    effects: [{ kind: 'kill', who: 'A', cause: 'bitten by a venomous snake' }],
    text: '{A} {A#is|are} bitten by a venomous snake and is dead within the hour.',
  },
  {
    id: 'deaths.mine', modes: NORMAL, shape: 'unit', weight: 0.06,
    effects: [{ kind: 'kill', who: 'A', cause: 'triggered a hidden mine' }],
    text: '{A} {A#steps|step} on a pressure plate the Gamemakers buried in the dirt.',
  },
];
