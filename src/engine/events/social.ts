import type { EventTemplate } from '../types';
import { anyIn, canAlly, endgameFactor, hasAnyItem, hasWeapon, lostAlly, sameDistrict } from '../conditions';
import { DAY, GROUP, NIGHT, NORMAL } from './common';

const AB_IN_U: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }];
const A_IN_U_B_IN_V: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }];

export const SOCIAL_EVENTS: EventTemplate[] = [
  // --- Forming alliances ---
  {
    id: 'social.ally-watch', modes: NORMAL, shape: 'meet', weight: 0.8, when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }],
    text: '{A} and {B} cautiously agree to watch each other\'s backs.',
  },
  {
    id: 'social.ally-water', modes: NORMAL, times: DAY, shape: 'meet', weight: 0.5, when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }, { kind: 'drink', who: 'U' }, { kind: 'drink', who: 'V' }],
    text: '{A} {A#offers|offer} {B} a drink of water instead of a fight. By nightfall, the two are allies.',
  },
  {
    id: 'social.ally-home', modes: NORMAL, shape: 'meet', weight: 1.5, tags: ['formsAlliance'],
    when: c => canAlly(c) && sameDistrict(c.A, c.B),
    effects: [{ kind: 'ally', a: 'U', b: 'V' }],
    text: '{A} and {B} were neighbors back home. Neither can bring {A.themself} to fight, so they team up.',
  },
  {
    id: 'social.ally-dark', modes: NORMAL, times: NIGHT, shape: 'meet', weight: 0.5, when: canAlly, tags: ['selfStaged', 'formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }],
    text: '{A} and {B} stumble into each other in the dark and, instead of fighting, share a fire.',
  },
  {
    id: 'social.ally-gift', modes: NORMAL, shape: 'meet', weight: 0.4, tags: ['formsAlliance'],
    when: c => canAlly(c) && hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: 'B', item: 'anyItem' }, { kind: 'ally', a: 'U', b: 'V' }],
    text: '{A} {A#offers|offer} {B} {A.their} {item} as a sign of trust, and the two become allies.',
  },
  {
    id: 'social.join-group', modes: NORMAL, shape: 'meet', uSize: [2, 5], roles: A_IN_U_B_IN_V, weight: 0.7,
    when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }],
    text: '{B} approaches {U} with {B.their} hands raised. After a tense argument, they let {B.them} join.',
  },
  {
    id: 'social.recruit', modes: NORMAL, times: DAY, shape: 'meet', uSize: [2, 5], roles: A_IN_U_B_IN_V, weight: 0.5,
    when: canAlly, tags: ['formsAlliance'],
    effects: [{ kind: 'ally', a: 'U', b: 'V' }],
    text: '{A} {A#convinces|convince} the others that {B} is more useful alive, and {B} joins the group.',
  },
  // --- Encounters that don't become alliances ---
  {
    id: 'social.refused', modes: NORMAL, shape: 'meet', weight: 0.5,
    effects: [{ kind: 'move', who: 'V' }],
    text: '{A} {A#offers|offer} {B} an alliance. {B} refuses and slips away toward {zone}.',
  },
  {
    id: 'social.back-away', modes: NORMAL, shape: 'meet', uSize: [1, 6], vSize: [1, 6], weight: 0.7, tags: ['selfStaged'],
    effects: [{ kind: 'move', who: 'V' }],
    text: '{U} {U#spots|spot} {V} across a clearing. Nobody wants a fight today, and {V} {V#backs|back} off toward {zone}.',
  },
  {
    id: 'social.mercy', modes: NORMAL, shape: 'meet', weight: 0.4, when: c => hasWeapon(c.A),
    effects: [{ kind: 'move', who: 'V' }],
    text: '{A} {A#has|have} {B} at {A.their} mercy, but {A#lowers|lower} {A.their} {A.weapon} and {A#lets|let} {B.them} run to {zone}.',
  },
  // --- Inside alliances ---
  {
    id: 'social.bond-meal', modes: NORMAL, shape: 'unit', uSize: GROUP, weight: 0.6,
    effects: [],
    text: '{U} talk about who they\'ll be when this is all over, as if any of them could be sure.',
  },
  {
    id: 'social.bond-promise', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: 0.5,
    effects: [],
    text: '{A} and {B} promise each other that, whatever happens, they won\'t be the ones to end it.',
  },
  {
    id: 'social.leader-argument', modes: NORMAL, shape: 'unit', uSize: [3, 6], roles: AB_IN_U, weight: 0.4,
    effects: [],
    text: '{A} and {B} argue over who should be giving the orders. The group holds together, barely.',
  },
  {
    id: 'social.suspicion', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: c => 0.2 + 0.6 * endgameFactor(c),
    effects: [{ kind: 'grudge', holder: 'A', against: 'B' }],
    text: '{A} {A#catches|catch} {B} eyeing {A.their} supplies and decides to sleep with one eye open.',
  },
  {
    id: 'social.split-amicable', modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }],
    weight: c => 0.1 + 0.5 * endgameFactor(c),
    effects: [{ kind: 'disband', who: 'U', reason: 'split' }, { kind: 'move', who: 'A' }],
    text: '{U} agree it\'s time to go their separate ways. {A} heads off first, toward {zone}.',
  },
  {
    id: 'social.dissolve', modes: NORMAL, shape: 'unit', uSize: [3, 6], roles: [{ key: 'A', from: 'U' }],
    weight: c => 0.05 + 0.3 * endgameFactor(c),
    effects: [{ kind: 'disband', who: 'U', reason: 'quarrel' }, { kind: 'move', who: 'A' }],
    text: '{U} can no longer agree on anything. The alliance falls apart, and {A} storms off to {zone}.',
  },
  {
    id: 'social.quarrel', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: c => 0.1 + 0.4 * endgameFactor(c),
    effects: [{ kind: 'leave', who: 'A', reason: 'quarrel' }, { kind: 'move', who: 'A' }, { kind: 'grudge', holder: 'A', against: 'B' }],
    text: '{A} and {B} argue bitterly over who is pulling their weight. {A} storms off alone toward {zone}.',
  },
  {
    id: 'social.go-alone', modes: NORMAL, shape: 'unit', uSize: [3, 6], roles: [{ key: 'A', from: 'U' }],
    weight: c => 0.1 + 0.4 * endgameFactor(c),
    effects: [{ kind: 'leave', who: 'A', reason: 'split' }, { kind: 'move', who: 'A' }],
    text: '{A} {A#decides|decide} {A.they} {A|is|are} better off alone and slips away from the group toward {zone}.',
  },
  // --- Betrayal ---
  {
    id: 'social.betray-sleep', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: 0.12, tags: ['betrayal'],
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'betrayed by an ally' }, { kind: 'move', who: 'A' }],
    text: '{A} {A#waits|wait} until {B} falls asleep, then kills {B.them} and slips away to {zone}.',
  },
  {
    id: 'social.betray-day', modes: NORMAL, times: DAY, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: 0.08, tags: ['betrayal'],
    when: c => hasWeapon(c.A),
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'betrayed by an ally' }],
    text: 'Without warning, {A} turns {A.their} {A.weapon} on {B}. {B} dies staring at the ally {B.they} trusted.',
  },
  {
    id: 'social.betray-steal', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, roles: AB_IN_U, weight: 0.12, tags: ['betrayal'],
    when: c => hasAnyItem(c.B),
    effects: [
      { kind: 'take', from: 'B', to: 'A', item: 'anyItem' }, { kind: 'leave', who: 'A', reason: 'betrayal' },
      { kind: 'move', who: 'A' }, { kind: 'grudge', holder: 'U', against: 'A' },
    ],
    text: '{A} {A#steals|steal} {B}\'s {item} in the night and abandons the group, heading for {zone}.',
  },
  // --- Grief ---
  {
    id: 'social.mourn', modes: NORMAL, shape: 'unit', uSize: [1, 6], weight: 0.6,
    when: c => anyIn(c.U, t => lostAlly(c, t)),
    effects: [],
    text: '{U} {U#takes|take} a quiet moment to mourn the allies {U.they} {U|has|have} lost.',
  },
  {
    id: 'social.vow', modes: NORMAL, shape: 'unit', weight: 0.5,
    when: c => (c.A?.grudges.length ?? 0) > 0,
    effects: [],
    text: '{A} {A#sharpens|sharpen} a stick by the fire and swears {A.they} will have revenge.',
  },
];
