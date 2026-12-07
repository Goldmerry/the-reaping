import type { EventTemplate } from '../types';
import { isHurt } from '../conditions';
import { GROUP, NIGHT, NORMAL } from './common';

export const SPONSOR_EVENTS: EventTemplate[] = [
  {
    id: 'sponsor.food', modes: NORMAL, shape: 'unit', weight: 0.08, tags: ['sponsor'],
    effects: [{ kind: 'give', who: 'A', item: 'food' }],
    text: 'A silver parachute drifts down to {A}. Inside is {aItem}.',
  },
  {
    id: 'sponsor.water', modes: NORMAL, shape: 'unit', weight: 0.08, tags: ['sponsor'],
    effects: [{ kind: 'give', who: 'A', item: 'water' }],
    text: 'A parachute lands at {A}\'s feet carrying {aItem}.',
  },
  {
    id: 'sponsor.medicine', modes: NORMAL, shape: 'unit', weight: 0.06, tags: ['sponsor'],
    effects: [{ kind: 'give', who: 'A', item: 'medicine' }],
    text: '{A} {A#receives|receive} a gift from a sponsor: {aItem}.',
  },
  {
    id: 'sponsor.weapon', modes: NORMAL, shape: 'unit', weight: 0.06, tags: ['sponsor'],
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }],
    text: 'A sponsor sends {A} {aItem}. {A.They} {A|grins|grin} up at the sky.',
  },
  {
    id: 'sponsor.heal-now', modes: NORMAL, shape: 'unit', weight: 0.12, tags: ['sponsor'],
    when: c => isHurt(c.A),
    effects: [{ kind: 'heal', who: 'A' }],
    text: 'A parachute brings {A} a pot of medicine, and {A.they} {A|treats|treat} {A.their} wounds at once.',
  },
  {
    id: 'sponsor.sleeping-bag', modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.06, tags: ['sponsor'],
    effects: [{ kind: 'give', who: 'A', item: 'sleepingBag' }],
    text: 'As the temperature drops, a parachute delivers {aItem} to {A}.',
  },
  {
    id: 'sponsor.note', activities: ['sponsor'], modes: NORMAL, shape: 'unit', weight: 0.05,
    effects: [],
    text: '{A} {A#receives|receive} a parachute with nothing inside but a note: "Keep going."',
  },
  {
    id: 'sponsor.group-feast', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 0.08, tags: ['sponsor'],
    effects: [{ kind: 'eat', who: 'U' }, { kind: 'drink', who: 'U' }],
    text: 'A sponsor sends {U} a parachute packed with bread, fruit and water. They eat like royalty.',
  },
  {
    id: 'sponsor.group-medkit', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 0.06, tags: ['sponsor'],
    roles: [{ key: 'A', from: 'U' }],
    effects: [{ kind: 'give', who: 'A', item: 'medicine' }],
    text: 'A parachute lands in the middle of the group\'s camp. {A} unwraps {aItem}.',
  },
];
