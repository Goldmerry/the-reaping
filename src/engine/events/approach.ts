import type { EventTemplate } from '../types';
import { holdsGrudge, inZone, isHungry, isHurt } from '../conditions';
import { ANY, DAY, GROUP, NIGHT } from './common';

/** Encounter openers: set the scene before a clash. Never change state. */
const base = { modes: ['normal'], role: 'approach', shape: 'meet', effects: [] } as const satisfies Partial<EventTemplate>;
const A_IN_U_B_IN_V: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }];

export const APPROACH_EVENTS: EventTemplate[] = [
  // --- Any sizes ---
  { ...base, id: 'approach.tracks', times: DAY, uSize: ANY, vSize: ANY, weight: 1, effects: [],
    text: '{U} {U#follows|follow} a trail of fresh footprints straight to {V}.' },
  { ...base, id: 'approach.snap', uSize: ANY, vSize: ANY, weight: 1, effects: [],
    text: 'A snapped branch gives {V} away, and {U} {U#turns|turn} toward the sound.' },
  { ...base, id: 'approach.stumble', uSize: ANY, vSize: ANY, weight: 1, effects: [],
    text: '{V} {V#stumbles|stumble} right into {U} out of nowhere.' },
  { ...base, id: 'approach.smoke', times: DAY, uSize: ANY, vSize: ANY, weight: 0.8, effects: [],
    text: "{U} {U#spots|spot} a thin line of smoke and {U#creeps|creep} toward {V}'s camp." },
  { ...base, id: 'approach.firelight', times: NIGHT, uSize: ANY, vSize: ANY, weight: 1, effects: [],
    text: "In the dark, {U} {U#notices|notice} the faint glow of {V}'s fire." },
  { ...base, id: 'approach.waterline', uSize: ANY, vSize: ANY, weight: 1.5, when: c => inZone(c, 'river'), effects: [],
    text: "{U} {U#reaches|reach} the water's edge just as {V} {V#arrives|arrive}." },
  { ...base, id: 'approach.rain', uSize: ANY, vSize: ANY, weight: 0.5, effects: [],
    text: 'Rain masks every sound, and {U} {U#is|are} almost on top of {V} before anyone notices.' },
  // --- One on one ---
  { ...base, id: 'approach.stalk', weight: 1, effects: [],
    text: '{A} {A#stalks|stalk} {B} for an hour, waiting for the right moment.' },
  { ...base, id: 'approach.dead-end', times: DAY, weight: 0.8, effects: [],
    text: '{A} {A#herds|herd} {B} toward a dead end between the rocks.' },
  { ...base, id: 'approach.locked-eyes', weight: 0.8, effects: [],
    text: '{A} and {B} lock eyes across a narrow gap. Neither looks away.' },
  { ...base, id: 'approach.waiting-dark', times: NIGHT, weight: 1, effects: [],
    text: '{A} {A#waits|wait} motionless in the dark beside the path {B} always takes.' },
  { ...base, id: 'approach.muttering', weight: 0.6, effects: [],
    text: '{A} {A#hears|hear} {B} muttering to {B.themself} and follows the sound.' },
  { ...base, id: 'approach.glint', times: DAY, weight: 0.6, effects: [],
    text: "Sunlight glints off {B}'s gear, and {A} catches the flash from far off." },
  { ...base, id: 'approach.grudge', weight: 2, when: c => holdsGrudge(c.A, c.B), effects: [],
    text: '{A} {A#recognizes|recognize} {B}, and {A.their} grip tightens.' },
  { ...base, id: 'approach.blood-trail', weight: 1.5, when: c => c.V.some(t => isHurt(t)) && !!c.B && isHurt(c.B), effects: [],
    text: '{A} {A#follows|follow} a trail of blood to where {B} is resting.' },
  { ...base, id: 'approach.hungry-eyes', weight: 1.2, when: c => isHungry(c.A) && !!c.B && c.B.inventory.includes('food'), effects: [],
    text: "Desperate for food, {A} creeps toward {B}'s pack." },
  // --- Group vs one ---
  { ...base, id: 'approach.net', uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 1, effects: [],
    text: '{U} fan out quietly, closing a net around {B}.' },
  { ...base, id: 'approach.scout-signal', times: DAY, uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.8, effects: [],
    text: '{A} {A#scouts|scout} ahead and signals to the others: {B} is alone.' },
  // --- One vs group ---
  { ...base, id: 'approach.flat-grass', vSize: GROUP, roles: A_IN_U_B_IN_V, weight: 1, effects: [],
    text: '{A} {A#lies|lie} flat and still, watching {V} pass.' },
  { ...base, id: 'approach.straggler', times: NIGHT, vSize: GROUP, roles: A_IN_U_B_IN_V, weight: 1, effects: [],
    text: '{A} {A#trails|trail} {V} at a distance, waiting for one of them to fall behind.' },
  // --- Group vs group ---
  { ...base, id: 'approach.ridge', uSize: GROUP, vSize: GROUP, weight: 1, effects: [],
    text: '{U} crest a ridge and find {V} camped below.' },
  { ...base, id: 'approach.crossing', uSize: GROUP, vSize: GROUP, weight: 0.8, effects: [],
    text: '{U} and {V} spot each other across a ravine and head for the only crossing.' },
];
