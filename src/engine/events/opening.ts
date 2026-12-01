import type { EventTemplate } from '../types';
import { canAlly } from '../conditions';
import { ANY, OPENING } from './common';

export const OPENING_EVENTS: EventTemplate[] = [
  // --- Grab and run ---
  {
    id: 'opening.grab-weapon-flee', modes: OPENING, shape: 'unit', weight: 3,
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#snatches|snatch} {aItem} from the edge of the pile and sprints toward {zone}.',
  },
  {
    id: 'opening.grab-supply-flee', modes: OPENING, shape: 'unit', weight: 3,
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#grabs|grab} {aItem} and vanishes into {zone}.',
  },
  {
    id: 'opening.grab-water-flee', modes: OPENING, shape: 'unit', weight: 1.5,
    effects: [{ kind: 'give', who: 'A', item: 'water' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#scoops|scoop} up {aItem} on the run and heads for {zone}.',
  },
  {
    id: 'opening.backpack', modes: OPENING, shape: 'unit', weight: 2,
    effects: [{ kind: 'give', who: 'A', item: 'food' }, { kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#hauls|haul} a bulging backpack off the pile and makes for {zone} without looking back.',
  },
  {
    id: 'opening.flee-empty', modes: OPENING, shape: 'unit', weight: 3,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{A} {A#runs|run} from the Cornucopia empty-handed, heading straight for {zone}.',
  },
  {
    id: 'opening.frozen', modes: OPENING, shape: 'unit', weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{A} {A#stands|stand} frozen on {A.their} platform for a long moment before bolting toward {zone}.',
  },
  {
    id: 'opening.trip', modes: OPENING, shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#trips|trip} in the stampede and wrenches {A.their} knee, but still limps away toward {zone}.',
  },
  // --- Stay at the Cornucopia ---
  {
    id: 'opening.claim-pile', modes: OPENING, shape: 'unit', weight: 1,
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }, { kind: 'give', who: 'A', item: 'food' }],
    text: '{A} {A#claims|claim} {aItem} and digs in at the Cornucopia, daring anyone to come close.',
  },
  {
    id: 'opening.hide-crate', modes: OPENING, shape: 'unit', weight: 1,
    effects: [],
    text: '{A} {A#hides|hide} behind a crate at the Cornucopia and waits for the chaos to die down.',
  },
  // --- Fallback for any unit ---
  {
    id: 'opening.scatter', modes: OPENING, shape: 'unit', uSize: ANY, weight: 0.5,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#scatters|scatter} from the Cornucopia toward {zone}.',
  },
  // --- Violence ---
  {
    id: 'opening.kill-blade', modes: OPENING, shape: 'meet', weight: 1.7,
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }, { kind: 'kill', who: 'B', by: 'A', cause: 'cut down at the Cornucopia' }],
    text: '{A} {A#grabs|grab} {aItem} and cuts down {B} before {B.they} can reach the supplies.',
  },
  {
    id: 'opening.kill-throw', modes: OPENING, shape: 'meet', weight: 1.3,
    effects: [{ kind: 'give', who: 'A', item: 'spear' }, { kind: 'kill', who: 'B', by: 'A', cause: 'struck by a thrown spear' }],
    text: '{A} {A#hurls|hurl} {aItem} across the clearing. It finds {B}, who falls and does not get up.',
  },
  {
    id: 'opening.kill-backpack', modes: OPENING, shape: 'meet', weight: 1.3,
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'kill', who: 'B', by: 'A', cause: 'killed fighting over a backpack' }],
    text: '{A} and {B} wrestle over the same backpack. {A} comes away with it; {B} never gets up.',
  },
  {
    id: 'opening.kill-chase', modes: OPENING, shape: 'meet', weight: 1.3,
    effects: [{ kind: 'give', who: 'A', item: 'knife' }, { kind: 'kill', who: 'B', by: 'A', cause: 'chased down at the edge of the clearing' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#snatches|snatch} {aItem}, chases {B} to the edge of the clearing and kills {B.them}, then disappears into {zone}.',
  },
  {
    id: 'opening.kill-trample', modes: OPENING, shape: 'meet', weight: 0.8,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'shoved into the fighting' }],
    text: '{A} {A#shoves|shove} {B} out of the way in the scramble, straight into the path of a swinging blade. {B} dies in the crush.',
  },
  {
    id: 'opening.kill-axe', modes: OPENING, shape: 'meet', weight: 1,
    effects: [{ kind: 'give', who: 'A', item: 'axe' }, { kind: 'kill', who: 'B', by: 'A', cause: 'killed with an axe' }],
    text: '{A} {A#wrenches|wrench} {aItem} free of the pile and swings it at {B}. {B} is dead before {B.they} {B|hits|hit} the ground.',
  },
  // --- Non-lethal encounters ---
  {
    id: 'opening.slash-escape', modes: OPENING, shape: 'meet', weight: 1,
    effects: [{ kind: 'give', who: 'A', item: 'knife' }, { kind: 'injure', who: 'B' }, { kind: 'move', who: 'V' }],
    text: '{A} {A#slashes|slash} at {B} with {aItem}, but {B} twists away and escapes toward {zone}, bleeding.',
  },
  {
    id: 'opening.steal-pack', modes: OPENING, shape: 'meet', weight: 0.8,
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#rips|rip} a pack out of {B}\'s hands and runs for {zone}.',
  },
  {
    id: 'opening.ally-flee', modes: OPENING, shape: 'meet', weight: 1, when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }, { kind: 'move', who: 'UV' }],
    text: '{A} and {B} lock eyes across the chaos, nod once, and flee together toward {zone}.',
  },
  {
    id: 'opening.ally-hold', modes: OPENING, shape: 'meet', weight: 0.6, when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }, { kind: 'give', who: 'A', item: 'randomWeapon' }, { kind: 'give', who: 'B', item: 'randomWeapon' }],
    text: '{A} and {B} arm themselves and stand back to back, claiming the Cornucopia together.',
  },
  {
    id: 'opening.ally-rescue', modes: OPENING, shape: 'meet', weight: 0.5, when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }, { kind: 'move', who: 'UV' }],
    text: '{A} {A#pulls|pull} {B} out of the way of a falling crate. Without a word, the two of them run for {zone} together.',
  },
];
