import type { EventTemplate } from '../types';
import { isHurt } from '../conditions';
import { ANY, FEAST, GROUP } from './common';

/** The Feast: every living tribute starts the phase at the Cornucopia. */
export const FEAST_EVENTS: EventTemplate[] = [
  {
    id: 'feast.stay-away', modes: FEAST, shape: 'unit', uSize: ANY, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#watches|watch} the feast from the treeline, {U#decides|decide} it isn\'t worth the risk and {U#slips|slip} away to {zone}.',
  },
  {
    id: 'feast.clean-grab', modes: FEAST, shape: 'unit', weight: 1,
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'give', who: 'A', item: 'food' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#sprints|sprint} to the feast table, grabs a pack and gets away cleanly to {zone}.',
  },
  {
    id: 'feast.wounded-grab', modes: FEAST, shape: 'unit', weight: 0.6,
    effects: [{ kind: 'give', who: 'A', item: 'randomWeapon' }, { kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#snatches|snatch} {aItem} from the table but takes a nasty wound escaping to {zone}.',
  },
  {
    id: 'feast.medicine', modes: FEAST, shape: 'unit', weight: 2,
    when: c => isHurt(c.A),
    effects: [{ kind: 'heal', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#risks|risk} everything at the feast for medicine, and it pays off. {A.They} {A|limps|limp} away to {zone}, already feeling stronger.',
  },
  {
    id: 'feast.too-late', modes: FEAST, shape: 'unit', weight: 0.5,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{A} {A#reaches|reach} the feast too late. The table is picked clean, and {A.they} {A|retreats|retreat} to {zone}.',
  },
  {
    id: 'feast.group-rush', modes: FEAST, shape: 'unit', uSize: GROUP, weight: 1,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    effects: [{ kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'give', who: 'B', item: 'randomWeapon' }, { kind: 'eat', who: 'U' }, { kind: 'move', who: 'U' }],
    text: '{U} rush the table together. {A} and {B} each grab a pack, and the group retreats to {zone} to share the spoils.',
  },
  {
    id: 'feast.ambush-kill', modes: FEAST, shape: 'meet', weight: 1.2,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'ambushed at the Feast' }, { kind: 'give', who: 'A', item: 'randomSupply' }],
    text: '{A} {A#lies|lie} in wait beside the feast table and kills {B} the moment {B.they} {B|reaches|reach} for a pack.',
  },
  {
    id: 'feast.group-ambush', modes: FEAST, shape: 'meet', uSize: GROUP, weight: 1,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }],
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'ambushed at the Feast' }],
    text: '{U} surround {B} at the feast table. {A} strikes the killing blow.',
  },
  {
    id: 'feast.standoff', modes: FEAST, shape: 'meet', weight: 0.8,
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'give', who: 'A', item: 'randomSupply' }, { kind: 'move', who: 'V' }],
    text: '{A} and {B} reach the table at the same moment. {A} drives {B} off toward {zone} and keeps the pack.',
  },
];
