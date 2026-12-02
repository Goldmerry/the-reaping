import type { EventTemplate } from '../types';
import { hasItem, hasWeapon, holdsGrudge, inZone } from '../conditions';
import { DAY, GROUP, NIGHT, NORMAL } from './common';

const A_IN_U_B_IN_V: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }];

export const COMBAT_EVENTS: EventTemplate[] = [
  // --- Solo vs solo kills ---
  {
    id: 'combat.ambush-armed', tags: ['ambush'], modes: NORMAL, shape: 'meet', weight: 1, when: c => hasWeapon(c.A),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'ambushed' }],
    text: '{A} {A#ambushes|ambush} {B} with {A.their} {A.weapon}. It is over in seconds.',
  },
  {
    id: 'combat.struggle', modes: NORMAL, shape: 'meet', weight: 0.5,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed in a struggle' }],
    text: '{A} {A#jumps|jump} {B} from behind a boulder. {B} fights back hard, but does not survive the struggle.',
  },
  {
    id: 'combat.bow-shot', modes: NORMAL, times: DAY, shape: 'meet', weight: 1, tags: ['selfStaged'], when: c => hasItem(c.A, 'bow'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'shot with an arrow' }],
    text: '{A} {A#spots|spot} {B} across the clearing, draws {A.their} bow and fires. The arrow flies true.',
  },
  {
    id: 'combat.spear-throw', modes: NORMAL, times: DAY, shape: 'meet', weight: 0.8, tags: ['selfStaged'], when: c => hasItem(c.A, 'spear'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'impaled by a thrown spear' }],
    text: '{A} {A#hurls|hurl} {A.their} spear at {B} from thirty paces and kills {B.them}.',
  },
  {
    id: 'combat.trident', modes: NORMAL, shape: 'meet', weight: 0.8, when: c => hasItem(c.A, 'trident'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed with a trident' }],
    text: '{A} {A#corners|corner} {B} and finishes {B.them} with {A.their} trident.',
  },
  {
    id: 'combat.night-kill', modes: NORMAL, times: NIGHT, shape: 'meet', weight: 0.6, tags: ['selfStaged', 'ambush'], when: c => hasWeapon(c.A),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed in the night' }],
    text: '{A} {A#finds|find} {B} asleep and kills {B.them} in the dark with {A.their} {A.weapon}.',
  },
  {
    id: 'combat.snare', modes: NORMAL, shape: 'meet', weight: 0.5, when: c => hasItem(c.A, 'rope'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'caught in a trap' }],
    text: '{B} walks straight into the trap {A} rigged with {A.their} rope. {A} makes sure {B.they} never {B|gets|get} out.',
  },
  {
    id: 'combat.rock', modes: NORMAL, times: DAY, shape: 'meet', weight: 0.25, tags: ['selfStaged'],
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'struck by a rock' }],
    text: '{A} {A#drops|drop} a heavy rock on {B} from the high ground. {B} does not get up.',
  },
  {
    id: 'combat.ledge', modes: NORMAL, shape: 'meet', weight: 0.8, when: c => inZone(c, 'hills'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'pushed from a ledge' }],
    text: '{A} and {B} grapple on a narrow ledge in the hills. Only {A} is still standing when it\'s over.',
  },
  {
    id: 'combat.river-struggle', modes: NORMAL, shape: 'meet', weight: 0.8, when: c => inZone(c, 'river'),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'drowned in a fight' }],
    text: '{A} and {B} struggle in the shallows of the river. Only {A} climbs out.',
  },
  {
    id: 'combat.turned-tables', modes: NORMAL, shape: 'meet', weight: 0.4, when: c => hasWeapon(c.B),
    effects: [{ kind: 'kill', who: 'A', by: 'B', cause: 'killed while attacking' }],
    text: '{A} {A#attacks|attack} {B}, but {B} turns the fight around with {B.their} {B.weapon} and kills {A.them}.',
  },
  // --- Non-lethal fights ---
  {
    id: 'combat.wound-flee', modes: NORMAL, shape: 'meet', weight: 0.6,
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'move', who: 'V' }],
    text: '{A} and {B} trade blows until {B} breaks away, bleeding, and flees to {zone}.',
  },
  {
    id: 'combat.both-hurt', modes: NORMAL, shape: 'meet', weight: 0.4,
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'injure', who: 'B' }, { kind: 'move', who: 'V' }],
    text: '{A} and {B} fight to a bloody standstill. {B} limps off toward {zone}; {A} is in no state to follow.',
  },
  {
    id: 'combat.standoff', modes: NORMAL, shape: 'meet', weight: 0.6, when: c => hasWeapon(c.A) && hasWeapon(c.B),
    effects: [{ kind: 'move', who: 'V' }],
    text: '{A} and {B} circle each other with weapons raised until both decide it isn\'t worth it. {B} backs away toward {zone}.',
  },
  {
    id: 'combat.disarm', modes: NORMAL, shape: 'meet', weight: 0.5, when: c => hasWeapon(c.B),
    effects: [{ kind: 'take', from: 'B', to: 'A', item: 'anyWeapon' }, { kind: 'move', who: 'V' }, { kind: 'grudge', holder: 'B', against: 'A' }],
    text: '{A} {A#knocks|knock} the {item} out of {B}\'s hands and keeps it. {B} flees empty-handed to {zone}.',
  },
  {
    id: 'combat.slingshot', modes: NORMAL, times: DAY, shape: 'meet', weight: 0.6, when: c => hasItem(c.A, 'slingshot'),
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'move', who: 'V' }],
    text: '{A} {A#pelts|pelt} {B} with stones from {A.their} slingshot until {B} retreats, bruised, to {zone}.',
  },
  // --- Revenge ---
  {
    id: 'combat.revenge', modes: NORMAL, shape: 'meet', uSize: [1, 6], roles: A_IN_U_B_IN_V, weight: 0.5, tags: ['revenge'],
    when: c => holdsGrudge(c.A, c.B),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed in revenge' }],
    text: '{A} finally catches up with {B}. "This is for the ally you took from me," {A.they} {A|says|say}, and kills {B.them}.',
  },
  {
    id: 'combat.revenge-fails', modes: NORMAL, shape: 'meet', weight: 0.3, tags: ['revenge'],
    when: c => holdsGrudge(c.A, c.B),
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#charges|charge} {B} in a blind rage, but {B} is ready. {A} barely escapes to {zone}, wounded.',
  },
  // --- Groups ---
  {
    id: 'combat.group-corner', modes: NORMAL, shape: 'meet', uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 1,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'hunted down by an alliance' }],
    text: '{U} corner {B}. {A} delivers the killing blow.',
  },
  {
    id: 'combat.group-chase', modes: NORMAL, shape: 'meet', uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.5,
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'move', who: 'V' }],
    text: '{U} chase {B} through the undergrowth. {B} escapes, wounded, and goes to ground in {zone}.',
  },
  {
    id: 'combat.lone-strike', modes: NORMAL, times: NIGHT, shape: 'meet', vSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.4, tags: ['selfStaged', 'ambush'],
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed in a night raid' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#creeps|creep} up on the camp where {V} sleep, kills {B} and escapes into the dark toward {zone}.',
  },
  {
    id: 'combat.lone-wounds', modes: NORMAL, shape: 'meet', vSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.4,
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#is|are} spotted by {V}, but wounds {B} before escaping to {zone}.',
  },
  {
    id: 'combat.group-clash', modes: NORMAL, shape: 'meet', uSize: GROUP, vSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.8,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed in a clash between alliances' }, { kind: 'move', who: 'V' }],
    text: '{U} clash with {V}. {A} kills {B}, and the rest of {B.their} group scatters toward {zone}.',
  },
  {
    id: 'combat.group-faceoff', modes: NORMAL, shape: 'meet', uSize: GROUP, vSize: GROUP, weight: 0.5, tags: ['selfStaged'],
    effects: [{ kind: 'move', who: 'V' }],
    text: '{U} and {V} face off across a ravine, but neither group will make the first move. {V} eventually withdraw to {zone}.',
  },
];
