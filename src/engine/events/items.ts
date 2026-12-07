import type { EventTemplate } from '../types';
import { hasAnyItem, hasWeapon } from '../conditions';
import { AFTERNOON, DAY, GROUP, NIGHT, NORMAL } from './common';

export const ITEM_EVENTS: EventTemplate[] = [
  {
    id: 'items.hollow-log', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.5,
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }],
    text: '{A} {A#finds|find} {aItem} hidden inside a hollow log.',
  },
  {
    id: 'items.abandoned-camp', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.6,
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }],
    text: '{A} {A#stumbles|stumble} on an abandoned camp and {A#helps|help} {A.themself} to {aItem}.',
  },
  {
    id: 'items.craft-spear', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.8,
    when: c => !hasWeapon(c.A),
    effects: [{ kind: 'give', who: 'A', item: 'spear' }],
    text: '{A} {A#spends|spend} hours sharpening a long branch into a crude {item}.',
  },
  {
    id: 'items.craft-slingshot', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4,
    when: c => !hasWeapon(c.A),
    effects: [{ kind: 'give', who: 'A', item: 'slingshot' }],
    text: '{A} {A#rigs|rig} {aItem} from a forked stick and a strip of elastic torn from {A.their} pack.',
  },
  {
    id: 'items.dead-tree-knife', tags: ['itemFind'], modes: NORMAL, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'give', who: 'A', item: 'knife' }],
    text: '{A} {A#pries|pry} {aItem} out of a dead tree where someone must have hidden it.',
  },
  {
    id: 'items.tangled-bow', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.25,
    effects: [{ kind: 'give', who: 'A', item: 'bow' }],
    text: '{A} {A#finds|find} {aItem} and a handful of arrows tangled in a thornbush.',
  },
  {
    id: 'items.snagged-rope', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4,
    effects: [{ kind: 'give', who: 'A', item: 'rope' }],
    text: '{A} {A#finds|find} {aItem} snagged on a rock, as if dropped in a hurry.',
  },
  {
    id: 'items.roots-medkit', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'give', who: 'A', item: 'medicine' }],
    text: '{A} {A#spots|spot} {aItem} wedged in the roots of a fallen tree.',
  },
  {
    id: 'items.repair', modes: NORMAL, times: AFTERNOON, shape: 'unit', weight: 0.6,
    when: c => hasWeapon(c.A),
    effects: [],
    text: '{A} {A#spends|spend} the afternoon repairing and sharpening {A.their} {A.weapon}.',
  },
  {
    id: 'items.lose-stream', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.4,
    when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: null, item: 'anyItem' }],
    text: '{A} {A#loses|lose} {A.their} {item} while wading across a fast stream.',
  },
  {
    id: 'items.drop-flee', modes: NORMAL, shape: 'unit', weight: 0.3,
    when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: null, item: 'anyItem' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#panics|panic} at a noise in the brush and {A#drops|drop} {A.their} {item} while scrambling away to {zone}.',
  },
  {
    id: 'items.steal-sleeping', modes: NORMAL, times: NIGHT, shape: 'meet', weight: 0.8, tags: ['selfStaged'],
    when: c => hasAnyItem(c.B),
    effects: [{ kind: 'take', from: 'B', to: 'A', item: 'anyItem' }, { kind: 'grudge', holder: 'B', against: 'A' }],
    text: '{A} {A#creeps|creep} into {B}\'s camp while {B.they} {B|sleeps|sleep} and makes off with {B.their} {item}.',
  },
  {
    id: 'items.steal-caught', modes: NORMAL, shape: 'meet', weight: 0.5, tags: ['selfStaged'],
    when: c => hasAnyItem(c.B),
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }, { kind: 'grudge', holder: 'B', against: 'A' }],
    text: '{A} {A#tries|try} to steal from {B}, but {B} wakes and drives {A.them} off toward {zone} with a few bruises.',
  },
  {
    id: 'items.trade', modes: NORMAL, times: DAY, shape: 'meet', weight: 0.4,
    when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: 'B', item: 'anyItem' }],
    text: '{A} {A#trades|trade} {A.their} {item} to {B} in exchange for a promise of safe passage.',
  },
  {
    id: 'items.group-cache', tags: ['itemFind'], modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, weight: 0.6,
    roles: [{ key: 'A', from: 'U' }],
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }],
    text: '{U} discover a small supply cache. {A} takes charge of the {item}.',
  },
  {
    id: 'items.group-gift', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 0.5,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: 'B', item: 'anyItem' }],
    text: '{A} {A#hands|hand} {B} {A.their} {item}. "You need it more than I do."',
  },
];
