import type { EventTemplate } from '../types';
import { anyIn, hasItem, hasWeapon, inZone, isHungry, isThirsty } from '../conditions';
import { AFTERNOON, ANY, DAY, GROUP, NIGHT, NORMAL } from './common';

const hungryBoost = (base: number) => (c: Parameters<NonNullable<EventTemplate['when']>>[0]) =>
  base * (anyIn(c.U, t => isHungry(t)) ? 3 : 1);
const thirstyBoost = (base: number) => (c: Parameters<NonNullable<EventTemplate['when']>>[0]) =>
  base * (anyIn(c.U, t => isThirsty(t)) ? 5 : 1);

export const SURVIVAL_EVENTS: EventTemplate[] = [
  {
    id: 'survival.forage', tags: ['forage'], modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: hungryBoost(0.8),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{U} {U#forages|forage} for roots and wild berries and {U#scrapes|scrape} together a decent meal.',
  },
  {
    id: 'survival.fish', modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: hungryBoost(1.5),
    when: c => inZone(c, 'river'),
    effects: [{ kind: 'eat', who: 'U' }, { kind: 'drink', who: 'U' }],
    text: '{U} {U#catches|catch} fish in the shallows of the river and {U#eats|eat} well for once.',
  },
  {
    id: 'survival.spring', modes: NORMAL, shape: 'unit', uSize: ANY, weight: thirstyBoost(0.8),
    effects: [{ kind: 'drink', who: 'U' }],
    text: '{U} {U#finds|find} a clear spring and {U#drinks|drink} {U.their} fill.',
  },
  {
    id: 'survival.rainwater', modes: NORMAL, shape: 'unit', uSize: ANY, weight: thirstyBoost(0.4),
    effects: [{ kind: 'drink', who: 'U' }],
    text: '{U} {U#collects|collect} rainwater in broad leaves and {U#drinks|drink} every drop.',
  },
  {
    id: 'survival.nuts', tags: ['forage'], modes: NORMAL, times: AFTERNOON, shape: 'unit', uSize: ANY, weight: hungryBoost(0.5),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{U} {U#cracks|crack} open a pile of nuts gathered from beneath the trees.',
  },
  {
    id: 'survival.test-berries', tags: ['forage'], modes: NORMAL, times: DAY, shape: 'unit', uSize: ANY, weight: hungryBoost(0.5),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{U} {U#finds|find} a bush heavy with berries and carefully {U#tests|test} a few before eating.',
  },
  {
    id: 'survival.shelter', activities: ['camp'], modes: NORMAL, times: AFTERNOON, shape: 'unit', uSize: ANY, weight: 0.7,
    effects: [],
    text: '{U} {U#builds|build} a lean-to from fallen branches before dark.',
  },
  {
    id: 'survival.cave-corner', activities: ['camp'], modes: NORMAL, shape: 'unit', uSize: ANY, weight: 1,
    when: c => inZone(c, 'caves'),
    effects: [],
    text: '{U} {U#settles|settle} into a dry corner of the caves, out of the wind.',
  },
  {
    id: 'survival.hunt', modes: NORMAL, times: DAY, shape: 'unit', weight: hungryBoost(1),
    when: c => hasWeapon(c.A),
    effects: [{ kind: 'eat', who: 'A' }],
    text: '{A} {A#brings|bring} down a rabbit with {A.their} {A.weapon} and {A#roasts|roast} it over a tiny fire.',
  },
  {
    id: 'survival.snares', activities: ['snares'], modes: NORMAL, times: DAY, shape: 'unit', weight: hungryBoost(1),
    when: c => hasItem(c.A, 'rope'),
    effects: [{ kind: 'eat', who: 'A' }],
    text: '{A} {A#uses|use} {A.their} rope to set snares, and by evening has caught a meal.',
  },
  {
    id: 'survival.fire', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', uSize: ANY, weight: 1,
    when: c => anyIn(c.U, t => hasItem(t, 'matches')),
    effects: [],
    text: '{U} {U#risks|risk} a small fire and {U#sleeps|sleep} warm for once.',
  },
  {
    id: 'survival.sleeping-bag', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 1,
    when: c => hasItem(c.A, 'sleepingBag'),
    effects: [],
    text: '{A} {A#zips|zip} {A.themself} into {A.their} sleeping bag and sleeps soundly.',
  },
  {
    id: 'survival.shiver', activities: ['night'], modes: NORMAL, times: NIGHT, shape: 'unit', weight: 0.6,
    when: c => !hasItem(c.A, 'sleepingBag'),
    effects: [],
    text: '{A} {A#shivers|shiver} through the night with nothing to keep {A.them} warm.',
  },
  {
    id: 'survival.dig-water', modes: NORMAL, shape: 'unit', weight: 1.5,
    when: c => isThirsty(c.A),
    effects: [{ kind: 'drink', who: 'A' }],
    text: 'Desperate for water, {A} digs into a muddy bank until a little seeps through.',
  },
  {
    id: 'survival.hunger-pangs', modes: NORMAL, shape: 'unit', weight: 1,
    when: c => isHungry(c.A),
    effects: [],
    text: 'Hunger gnaws at {A}. {A.They} {A|chews|chew} on bitter grass just to quiet {A.their} stomach.',
  },
  {
    id: 'survival.river-wash', modes: NORMAL, times: DAY, shape: 'unit', weight: 1,
    when: c => inZone(c, 'river'),
    effects: [{ kind: 'drink', who: 'A' }],
    text: '{A} {A#washes|wash} the grime from {A.their} face in the river and {A#drinks|drink} deeply.',
  },
  {
    id: 'survival.eat-rations', modes: NORMAL, shape: 'unit', weight: 1.5,
    when: c => hasItem(c.A, 'food') && (c.A?.hunger ?? 0) >= 3,
    effects: [{ kind: 'consume', who: 'A', item: 'food' }],
    text: '{A} {A#eats|eat} a careful portion of {A.their} rations.',
  },
  {
    id: 'survival.group-share-food', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: hungryBoost(1),
    roles: [{ key: 'A', from: 'U' }],
    when: c => hasItem(c.A, 'food'),
    effects: [{ kind: 'consume', who: 'A', item: 'food' }, { kind: 'eat', who: 'U' }],
    text: '{A} {A#shares|share} {A.their} food with the rest of the group.',
  },
  {
    id: 'survival.group-share-water', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: thirstyBoost(1),
    roles: [{ key: 'A', from: 'U' }],
    when: c => hasItem(c.A, 'water'),
    effects: [{ kind: 'consume', who: 'A', item: 'water' }, { kind: 'drink', who: 'U' }],
    text: '{A} {A#passes|pass} around {A.their} flask of water, and everyone gets a mouthful.',
  },
  {
    id: 'survival.group-hunt', modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, weight: hungryBoost(0.8),
    roles: [{ key: 'A', from: 'U' }],
    when: c => hasWeapon(c.A),
    effects: [{ kind: 'eat', who: 'U' }],
    text: '{A} {A#leads|lead} a hunt with {A.their} {A.weapon}, and the whole group eats that night.',
  },
];
