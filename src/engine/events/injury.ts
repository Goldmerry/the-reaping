import type { EventTemplate } from '../types';
import { hasItem, isCritical, isHurt } from '../conditions';
import { DAY, GROUP, NORMAL } from './common';

export const INJURY_EVENTS: EventTemplate[] = [
  {
    id: 'injury.ankle', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.35,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#twists|twist} {A.their} ankle on a loose rock.',
  },
  {
    id: 'injury.cut-hand', modes: NORMAL, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#slices|slice} {A.their} hand open on a jagged stone.',
  },
  {
    id: 'injury.slope', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#slips|slip} down a muddy slope and {A#lands|land} hard at the edge of {zone}.',
  },
  {
    id: 'injury.wasps', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.3,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#disturbs|disturb} a nest of wasps and {A#is|are} stung again and again before {A.they} {A|escapes|escape}.',
  },
  {
    id: 'injury.burn', modes: NORMAL, shape: 'unit', weight: 0.4,
    when: c => hasItem(c.A, 'matches'),
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#burns|burn} {A.their} arm badly while trying to coax a fire to life.',
  },
  {
    id: 'injury.infection', modes: NORMAL, shape: 'unit', weight: 1,
    when: c => c.A?.health === 'injured' && !hasItem(c.A, 'medicine'),
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#watches|watch} {A.their} wound turn red and hot. Infection is setting in.',
  },
  {
    id: 'injury.treat-medkit', modes: NORMAL, shape: 'unit', weight: 3,
    when: c => isHurt(c.A) && hasItem(c.A, 'medicine'),
    effects: [{ kind: 'consume', who: 'A', item: 'medicine' }, { kind: 'heal', who: 'A' }],
    text: '{A} {A#cleans|clean} and bandages {A.their} wounds with {A.their} medical kit.',
  },
  {
    id: 'injury.herbs', modes: NORMAL, times: DAY, shape: 'unit', weight: 0.6,
    when: c => isHurt(c.A),
    effects: [{ kind: 'heal', who: 'A' }],
    text: '{A} {A#finds|find} a patch of healing herbs, chews them into a paste and packs {A.their} wound.',
  },
  {
    id: 'injury.rest-mend', modes: NORMAL, shape: 'unit', weight: 0.6,
    when: c => c.A?.health === 'injured',
    effects: [{ kind: 'heal', who: 'A' }],
    text: '{A} {A#rests|rest} for hours, and {A.their} injury finally begins to mend.',
  },
  {
    id: 'injury.delirious', wholeTurn: true, modes: NORMAL, shape: 'unit', weight: 1,
    when: c => isCritical(c.A),
    effects: [],
    text: '{A} {A#drifts|drift} in and out of consciousness, burning with fever.',
  },
  {
    id: 'injury.group-tend', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 2,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    when: c => isHurt(c.B),
    effects: [{ kind: 'heal', who: 'B' }],
    text: '{A} {A#cleans|clean} {B}\'s wounds with boiled water and fresh leaves.',
  },
  {
    id: 'injury.group-medkit', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 3,
    roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    when: c => isHurt(c.B) && hasItem(c.A, 'medicine'),
    effects: [{ kind: 'consume', who: 'A', item: 'medicine' }, { kind: 'heal', who: 'B' }],
    text: '{A} {A#uses|use} {A.their} medical kit to patch up {B}.',
  },
  {
    id: 'injury.group-climb', modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, weight: 0.4,
    roles: [{ key: 'A', from: 'U' }],
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#falls|fall} while the group scrambles over rocks, and the others have to help {A.them} along.',
  },
];
