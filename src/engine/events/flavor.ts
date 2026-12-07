import type { EventTemplate } from '../types';
import { hasWeapon } from '../conditions';
import { AFTERNOON, ANY, DAY, GROUP, MORNING, NIGHT, NORMAL } from './common';

export const FLAVOR_EVENTS: EventTemplate[] = [
  // --- Any unit, day ---
  {
    id: 'flavor.wander', modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: 1.2,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#wanders|wander} toward {zone}, looking for a better place to hide.',
  },
  {
    id: 'flavor.rest-shade', modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#rests|rest} in the shade, saving {U.their} strength.',
  },
  {
    id: 'flavor.scout', opensSection: true, modes: NORMAL, times: MORNING, shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#scouts|scout} the area around camp at first light and {U#finds|find} no sign of anyone.',
  },
  {
    id: 'flavor.wake-sore', opensSection: true, modes: NORMAL, times: MORNING, shape: 'unit', uSize: ANY, weight: 0.8,
    effects: [],
    text: '{U} {U#wakes|wake} stiff and sore, but alive.',
  },
  {
    id: 'flavor.heat', modes: NORMAL, times: AFTERNOON, shape: 'unit', uSize: ANY, weight: 0.8,
    effects: [],
    text: '{U} {U#shelters|shelter} from the punishing afternoon heat.',
  },
  {
    id: 'flavor.exhausted', wholeTurn: true, modes: NORMAL, times: AFTERNOON, shape: 'unit', uSize: ANY, weight: 0.8,
    effects: [],
    text: '{U} {U#is|are} too exhausted to do anything but sit and catch {U.their} breath.',
  },
  {
    id: 'flavor.rain', modes: NORMAL, shape: 'unit', uSize: ANY, weight: 0.5,
    effects: [],
    text: 'A cold rain falls, and {U} {U#spends|spend} hours soaked and miserable.',
  },
  // --- Any unit, night ---
  {
    id: 'flavor.stars', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#stares|stare} up at the cold stars, wondering how many nights are left.',
  },
  {
    id: 'flavor.sleep-fitful', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 0.6,
    effects: [],
    text: '{U} {U#sleeps|sleep} fitfully, waking at every snapped twig.',
  },
  {
    id: 'flavor.night-move', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 0.8,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#slips|slip} through the dark toward {zone}, hoping for a safer camp.',
  },
  // --- Solo ---
  {
    id: 'flavor.climb-tree', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#climbs|climb} high into a tree to get a look at the arena.',
  },
  {
    id: 'flavor.practice', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.8, when: c => hasWeapon(c.A),
    effects: [],
    text: '{A} {A#practices|practice} with {A.their} {A.weapon} until {A.their} arms ache.',
  },
  {
    id: 'flavor.homesick', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.7,
    effects: [],
    text: '{A} {A#thinks|think} about home and quietly {A#cries|cry} {A.themself} to sleep.',
  },
  {
    id: 'flavor.nightmare', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#wakes|wake} from a nightmare and {A#doesn\'t|don\'t} close {A.their} eyes again until dawn.',
  },
  {
    id: 'flavor.thicket', modes: NORMAL, shape: 'unit', weight: 0.7,
    effects: [],
    text: '{A} {A#hides|hide} in a thicket and {A#waits|wait} for the danger {A.they} {A|imagines|imagine} to pass.',
  },
  {
    id: 'flavor.stock-take', modes: NORMAL, times: AFTERNOON, shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#takes|take} stock of what little {A.they} {A|has|have} left, then {A#counts|count} it all again.',
  },
  {
    id: 'flavor.footprints', modes: NORMAL, times: MORNING, shape: 'unit', weight: 0.6,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{A} {A#finds|find} fresh footprints near {A.their} camp and quickly {A#moves|move} on to {zone}.',
  },
  {
    id: 'flavor.hum', modes: NORMAL, shape: 'unit', weight: 0.5,
    effects: [],
    text: '{A} {A#hums|hum} a song from home under {A.their} breath to stay calm.',
  },
  {
    id: 'flavor.noise-dark', modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#hears|hear} something moving in the dark and {A#holds|hold} {A.their} breath until it passes.',
  },
  {
    id: 'flavor.map', modes: NORMAL, times: MORNING, shape: 'unit', weight: 0.5,
    effects: [],
    text: '{A} {A#scratches|scratch} a rough map of the arena into the dirt.',
  },
  {
    id: 'flavor.talk-camera', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4,
    effects: [],
    text: '{A} {A#looks|look} up at the sky and {A#mutters|mutter} something to the watching audience.',
  },
  // --- Groups ---
  {
    id: 'flavor.group-watch', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: [3, 6], weight: 1,
    roles: [{ key: 'A', from: 'U' }],
    effects: [],
    text: '{A} {A#keeps|keep} watch while the others sleep.',
  },
  {
    id: 'flavor.pair-watch', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: [2, 2], weight: 1,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    effects: [],
    text: '{A} {A#keeps|keep} watch while {B} {B#sleeps|sleep}.',
  },
  {
    id: 'flavor.group-stories', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, weight: 0.8,
    effects: [],
    text: '{U} swap stories about home in low voices until they drift off.',
  },
  {
    id: 'flavor.group-huddle', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, weight: 0.8,
    effects: [],
    text: '{U} huddle together for warmth through the long night.',
  },
  {
    id: 'flavor.group-plan', modes: NORMAL, times: MORNING, shape: 'unit', uSize: GROUP, weight: 0.8,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} argue quietly over where to go next, then settle on {zone}.',
  },
  {
    id: 'flavor.group-joke', modes: NORMAL, times: AFTERNOON, shape: 'unit', uSize: GROUP, weight: 0.6,
    roles: [{ key: 'A', from: 'U' }],
    effects: [],
    text: '{A} {A#makes|make} a terrible joke, and for a moment the whole group forgets where they are.',
  },
  {
    id: 'flavor.group-train', modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, weight: 0.6,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    effects: [],
    text: '{A} {A#teaches|teach} {B} a few tricks for fighting at close quarters.',
  },
];
