import type { Ctx, EventTemplate, Tribute } from '../types';
import { hasAnyItem } from '../conditions';
import { GROUP, NIGHT } from './common';

/** What happens right after an encounter's clash. Reads the clash result; never kills or changes alliances. */
const base = { modes: ['normal'], role: 'aftermath', shape: 'meet' } as const satisfies Partial<EventTemplate>;
const A_IN_U_B_IN_V: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }];

const died = (c: Ctx, t: Tribute | undefined) => !!t && !!c.clash?.deaths.includes(t.id);
const lives = (t: Tribute | undefined) => !!t && t.alive;
const hurtInClash = (c: Ctx, t: Tribute | undefined) => !!t && !!c.clash?.injured.includes(t.id);
const quiet = (c: Ctx) => !!c.clash && c.clash.deaths.length === 0 && c.clash.injured.length === 0 && !c.clash.allied && !c.clash.itemsMoved;
const bothAlive = (c: Ctx) => lives(c.A) && lives(c.B);

export const AFTERMATH_EVENTS: EventTemplate[] = [
  // --- After side A kills B ---
  { ...base, id: 'aftermath.loot', weight: 1.5, when: c => died(c, c.B) && lives(c.A) && hasAnyItem(c.B),
    effects: [{ kind: 'take', from: 'B', to: 'A', item: 'anyItem' }],
    text: "{A} {A#takes|take} {B}'s {item}." },
  { ...base, id: 'aftermath.long-moment', weight: 1, when: c => died(c, c.B) && lives(c.A), effects: [],
    text: '{A} {A#stands|stand} over {B} for a long moment before walking away.' },
  { ...base, id: 'aftermath.close-eyes', weight: 0.7, when: c => died(c, c.B) && lives(c.A), effects: [],
    text: "{A} {A#kneels|kneel} and gently {A#closes|close} {B}'s eyes." },
  { ...base, id: 'aftermath.shaking', weight: 0.7, when: c => died(c, c.B) && lives(c.A), effects: [],
    text: "{A}'s hands won't stop shaking." },
  { ...base, id: 'aftermath.no-look-back', weight: 0.8, when: c => died(c, c.B) && lives(c.A), effects: [],
    text: "A cannon booms. {A} doesn't look back." },
  { ...base, id: 'aftermath.slip-away', weight: 0.8, when: c => died(c, c.B) && c.U.every(t => t.alive),
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#slips|slip} away to {zone} before anyone comes to investigate the cannon.' },
  { ...base, id: 'aftermath.divide-spoils', uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 1.2,
    when: c => died(c, c.B) && lives(c.A) && hasAnyItem(c.B),
    effects: [{ kind: 'take', from: 'B', to: 'A', item: 'anyItem' }],
    text: '{U} divide up what {B} was carrying. {A} keeps the {item}.' },
  { ...base, id: 'aftermath.grim-nod', uSize: GROUP, roles: A_IN_U_B_IN_V, weight: 0.8,
    when: c => died(c, c.B) && c.U.every(t => t.alive), effects: [],
    text: '{U} share a grim nod. One fewer to worry about.' },
  // --- After the attacker dies instead ---
  { ...base, id: 'aftermath.survivor-loot', weight: 1.2, when: c => died(c, c.A) && lives(c.B) && hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: 'B', item: 'anyItem' }],
    text: "{B} takes {A}'s {item} and slips away." },
  { ...base, id: 'aftermath.survivor-shaken', weight: 1, when: c => died(c, c.A) && lives(c.B), effects: [],
    text: '{B} sinks to the ground beside {A}, shaking.' },
  // --- After a wounding ---
  { ...base, id: 'aftermath.bind-wound', weight: 1, when: c => hurtInClash(c, c.B) && lives(c.B) && !c.clash?.deaths.length, effects: [],
    text: '{B} tears a strip from {B.their} sleeve and binds the wound.' },
  { ...base, id: 'aftermath.grit-teeth', weight: 1, when: c => hurtInClash(c, c.A) && lives(c.A), effects: [],
    text: '{A} {A#presses|press} a hand to {A.their} wound and grits {A.their} teeth.' },
  { ...base, id: 'aftermath.healing-moss', weight: 0.3, when: c => hurtInClash(c, c.B) && lives(c.B),
    effects: [{ kind: 'heal', who: 'B' }],
    text: '{B} finds a patch of healing moss and packs {B.their} wound with it.' },
  // --- After a theft ---
  { ...base, id: 'aftermath.prize', weight: 1, when: c => !!c.clash?.theft && lives(c.A), effects: [],
    text: '{A} {A#turns|turn} {A.their} prize over in {A.their} hands, grinning.' },
  { ...base, id: 'aftermath.get-it-back', weight: 1,
    when: c => !!c.clash?.theft && !c.clash.deaths.length && bothAlive(c),
    effects: [{ kind: 'grudge', holder: 'B', against: 'A' }],
    text: '{B} swears {B.they} will get it back.' },
  // --- After a standoff ---
  { ...base, id: 'aftermath.held-breath', weight: 1, when: c => quiet(c) && lives(c.A), effects: [],
    text: "{A} {A#lets|let} out a breath {A.they} didn't know {A.they} {A|was|were} holding." },
  { ...base, id: 'aftermath.out-of-sight', weight: 0.8, when: c => quiet(c) && bothAlive(c), effects: [],
    text: '{A} {A#watches|watch} until {B} is out of sight.' },
  // --- After an alliance forms ---
  { ...base, id: 'aftermath.seal-deal', weight: 1, when: c => !!c.clash?.allied && bothAlive(c),
    effects: [{ kind: 'eat', who: 'U' }, { kind: 'eat', who: 'V' }],
    text: '{U} and {V} share a meal to seal the deal.' },
  { ...base, id: 'aftermath.compare-notes', weight: 1, when: c => !!c.clash?.allied && bothAlive(c), effects: [],
    text: '{A} and {B} trade what they know about the arena.' },
  { ...base, id: 'aftermath.stories', weight: 0.8, when: c => !!c.clash?.allied && bothAlive(c), effects: [],
    text: '{A} and {B} swap names and stories from home.' },
  { ...base, id: 'aftermath.first-watch', times: NIGHT, weight: 1, when: c => !!c.clash?.allied && bothAlive(c), effects: [],
    text: '{A} {A#offers|offer} to take the first watch. {B} gratefully accepts.' },
  { ...base, id: 'aftermath.wary', times: NIGHT, weight: 0.7, when: c => !!c.clash?.allied && bothAlive(c), effects: [],
    text: 'Neither {A} nor {B} sleeps much that night, each keeping half an eye on the other.' },
];
