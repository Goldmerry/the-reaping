import type { EventTemplate, HazardId } from '../types';
import { hasAnyItem, hasItem, hasWeapon } from '../conditions';
import { ANY, ARENA, GROUP } from './common';

const h = (...hazards: HazardId[]) => ({ modes: ARENA, hazards });
const A_B_IN_U: EventTemplate['roles'] = [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }];
const A_IN_U: EventTemplate['roles'] = [{ key: 'A', from: 'U' }];

export const ARENA_EVENTS: EventTemplate[] = [
  // --- Wildfire ---
  {
    id: 'arena.fire-escape', ...h('wildfire'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#outruns|outrun} the flames and {U#reaches|reach} the safety of {zone}.',
  },
  {
    id: 'arena.fire-burned', ...h('wildfire'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: '{A} {A#is|are} caught by the edge of the fire and badly burned before reaching {zone}.',
  },
  {
    id: 'arena.fire-death', ...h('wildfire'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'burned in the wildfire' }],
    text: '{A} {A#is|are} trapped between the flames and a cliff face, and cannot escape the fire.',
  },
  {
    id: 'arena.fire-river', ...h('wildfire'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'move', who: 'U', to: 'river' }],
    text: '{A} {A#dives|dive} into {zone} and waits out the fire underwater, surfacing only to breathe.',
  },
  {
    id: 'arena.fire-drag', ...h('wildfire'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{A} {A#drags|drag} {B} through the smoke, and the group reaches {zone} together.',
  },
  {
    id: 'arena.fire-left-behind', ...h('wildfire'), shape: 'unit', uSize: GROUP, roles: A_IN_U, weight: 0.5,
    effects: [{ kind: 'kill', who: 'A', cause: 'burned in the wildfire' }, { kind: 'move', who: 'U' }],
    text: 'The group runs from the fire toward {zone}, but {A} falls behind and is lost to the flames.',
  },
  // --- Flood (everyone starts in the hills) ---
  {
    id: 'arena.flood-climb', ...h('flood'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: '{U} {U#scrambles|scramble} higher into the hills, just ahead of the rising water.',
  },
  {
    id: 'arena.flood-swept', ...h('flood'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'drowned in the flood' }],
    text: '{A} {A#is|are} knocked off {A.their} feet by the surging water and dragged under.',
  },
  {
    id: 'arena.flood-loses-item', ...h('flood'), shape: 'unit', weight: 1, when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: null, item: 'anyItem' }],
    text: '{A} {A#reaches|reach} high ground, but the water tears {A.their} {item} away.',
  },
  {
    id: 'arena.flood-tree', ...h('flood'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#clings|cling} to a tree as the flood batters {A.them}, and comes away bruised and half-drowned.',
  },
  {
    id: 'arena.flood-rescue', ...h('flood'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [],
    text: '{A} {A#hauls|haul} {B} out of the water just in time.',
  },
  {
    id: 'arena.flood-group-loss', ...h('flood'), shape: 'unit', uSize: GROUP, roles: A_IN_U, weight: 0.5,
    effects: [{ kind: 'kill', who: 'A', cause: 'drowned in the flood' }],
    text: 'The group fights through the flood together, but the current tears {A} away from them.',
  },
  // --- Poison fog ---
  {
    id: 'arena.fog-flee', ...h('fog'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#flees|flee} the fog and {U#finds|find} clean air in {zone}.',
  },
  {
    id: 'arena.fog-blisters', ...h('fog'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }, { kind: 'move', who: 'U' }],
    text: 'The fog catches {A} before {A.they} can reach {zone}, leaving {A.their} skin blistered and raw.',
  },
  {
    id: 'arena.fog-death', ...h('fog'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'choked by poison fog' }],
    text: '{A} {A#stumbles|stumble} blindly through the fog until {A.their} lungs give out.',
  },
  {
    id: 'arena.fog-cloth', ...h('fog'), shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#soaks|soak} a strip of cloth and breathes through it, waiting out the fog with streaming eyes.',
  },
  {
    id: 'arena.fog-carry', ...h('fog'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }, { kind: 'move', who: 'U' }],
    text: '{B} collapses in the fog, and {A} carries {B.them} all the way to {zone}.',
  },
  // --- Mutations ---
  {
    id: 'arena.mutts-hide', ...h('mutts'), shape: 'unit', uSize: ANY, weight: 1.5,
    effects: [],
    text: '{U} {U#hides|hide} in silence while the beasts prowl past.',
  },
  {
    id: 'arena.mutts-run', ...h('mutts'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#runs|run} from the howling and {U#doesn\'t|don\'t} stop until reaching {zone}.',
  },
  {
    id: 'arena.mutts-mauled', ...h('mutts'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} mauled by a mutt before scrambling up a tree out of reach.',
  },
  {
    id: 'arena.mutts-killed', ...h('mutts'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'killed by mutts' }],
    text: '{A} {A#is|are} run down by a pack of mutts.',
  },
  {
    id: 'arena.mutts-fight', ...h('mutts'), shape: 'unit', weight: 1, when: c => hasWeapon(c.A),
    effects: [],
    text: '{A} {A#fights|fight} off a snarling mutt with {A.their} {A.weapon}.',
  },
  {
    id: 'arena.mutts-group-bite', ...h('mutts'), shape: 'unit', uSize: GROUP, roles: A_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{U} fight off the pack together, though {A} is badly bitten.',
  },
  {
    id: 'arena.mutts-overrun', ...h('mutts'), shape: 'unit', uSize: GROUP, roles: A_IN_U, weight: 0.5,
    effects: [{ kind: 'kill', who: 'A', cause: 'killed by mutts' }],
    text: 'The mutts overrun the group\'s camp. {A} doesn\'t make it out.',
  },
  // --- Earthquake ---
  {
    id: 'arena.quake-brace', ...h('quake'), shape: 'unit', uSize: ANY, weight: 1.5,
    effects: [],
    text: '{U} {U#throws|throw} {U.themself} flat and {U#rides|ride} out the shaking.',
  },
  {
    id: 'arena.quake-flee', ...h('quake'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#flees|flee} the splitting ground for {zone}.',
  },
  {
    id: 'arena.quake-crushed', ...h('quake'), shape: 'unit', weight: 0.6,
    effects: [{ kind: 'kill', who: 'A', cause: 'crushed in the earthquake' }],
    text: '{A} {A#is|are} crushed beneath a rockslide.',
  },
  {
    id: 'arena.quake-chasm', ...h('quake'), shape: 'unit', weight: 0.3,
    effects: [{ kind: 'kill', who: 'A', cause: 'fell into a chasm' }],
    text: 'The ground opens beneath {A}, and in an instant {A.they} {A|is|are} gone.',
  },
  {
    id: 'arena.quake-rib', ...h('quake'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} thrown against a boulder and cracks a rib.',
  },
  {
    id: 'arena.quake-save', ...h('quake'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [],
    text: '{A} {A#grabs|grab} {B} as the ground splits open and pulls {B.them} to safety.',
  },
  // --- Deep freeze ---
  {
    id: 'arena.freeze-burrow', ...h('freeze'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: '{U} {U#burrows|burrow} into a drift of leaves and {U#waits|wait} out the cold.',
  },
  {
    id: 'arena.freeze-frostbite', ...h('freeze'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#loses|lose} all feeling in {A.their} fingers to frostbite.',
  },
  {
    id: 'arena.freeze-death', ...h('freeze'), shape: 'unit', weight: 0.8, when: c => !hasItem(c.A, 'sleepingBag'),
    effects: [{ kind: 'kill', who: 'A', cause: 'froze to death' }],
    text: '{A} {A#curls|curl} up against the cold and never wakes up.',
  },
  {
    id: 'arena.freeze-bag', ...h('freeze'), shape: 'unit', weight: 2, when: c => hasItem(c.A, 'sleepingBag'),
    effects: [],
    text: '{A}\'s sleeping bag keeps {A.them} alive through the freeze.',
  },
  {
    id: 'arena.freeze-fire', ...h('freeze'), shape: 'unit', uSize: GROUP, weight: 1,
    effects: [],
    text: '{U} burn everything they can find to keep a fire alive until the freeze breaks.',
  },
  // --- Blizzard (Frozen Wastes) ---
  {
    id: 'arena.blizzard-shelter', ...h('blizzard'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: '{U} {U#huddles|huddle} in the lee of a boulder while the blizzard screams past.',
  },
  {
    id: 'arena.blizzard-lost', ...h('blizzard'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#loses|lose} all sense of direction in the blizzard and {U#stumbles|stumble} into {zone}.',
  },
  {
    id: 'arena.blizzard-frostbite', ...h('blizzard'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} caught in the open when the blizzard hits, and frostbite takes hold of {A.their} feet.',
  },
  {
    id: 'arena.blizzard-death', ...h('blizzard'), shape: 'unit', weight: 0.7, when: c => !hasItem(c.A, 'sleepingBag'),
    effects: [{ kind: 'kill', who: 'A', cause: 'lost in the blizzard' }],
    text: '{A} {A#wanders|wander} away from shelter in the driving snow and {A#is|are} never seen alive again.',
  },
  {
    id: 'arena.blizzard-bag', ...h('blizzard'), shape: 'unit', weight: 2, when: c => hasItem(c.A, 'sleepingBag'),
    effects: [],
    text: '{A} {A#crawls|crawl} into {A.their} sleeping bag and {A#rides|ride} out the blizzard half-buried in snow.',
  },
  {
    id: 'arena.blizzard-huddle', ...h('blizzard'), shape: 'unit', uSize: GROUP, weight: 1,
    effects: [],
    text: '{U} crowd together for warmth and take turns keeping watch until the blizzard passes.',
  },
  // --- Avalanche (Frozen Wastes) ---
  {
    id: 'arena.avalanche-outrun', ...h('avalanche'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#hears|hear} the roar in time and {U#scrambles|scramble} clear, all the way to {zone}.',
  },
  {
    id: 'arena.avalanche-watch', ...h('avalanche'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#watches|watch} the snow thunder down the far side of the ridge, close enough to feel it.',
  },
  {
    id: 'arena.avalanche-buried', ...h('avalanche'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} swept off {A.their} feet and buried, and {A#claws|claw} free bruised and half-frozen.',
  },
  {
    id: 'arena.avalanche-death', ...h('avalanche'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'buried in an avalanche' }],
    text: '{A} {A#disappears|disappear} beneath a wall of snow.',
  },
  {
    id: 'arena.avalanche-dig', ...h('avalanche'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }],
    text: '{B} is buried by the avalanche, and {A} digs {B.them} out with bare hands.',
  },
  // --- Eruption (Volcanic Island; everyone is driven to the beach) ---
  {
    id: 'arena.eruption-shelter', ...h('eruption'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: '{U} {U#crouches|crouch} at the edge of the surf while burning rock rains down on the jungle.',
  },
  {
    id: 'arena.eruption-burned', ...h('eruption'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} struck by a falling cinder and badly burned before reaching the shore.',
  },
  {
    id: 'arena.eruption-death', ...h('eruption'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'killed in the eruption' }],
    text: '{A} {A#is|are} caught high on the slopes as the lava breaks loose, and never reaches the beach.',
  },
  {
    id: 'arena.eruption-aftermath', ...h('eruption'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [{ kind: 'move', who: 'U' }],
    text: 'When the ash settles, {U} {U#picks|pick} a way through the smoking island toward {zone}.',
  },
  {
    id: 'arena.eruption-drag', ...h('eruption'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }],
    text: '{B} is hit by flying rock, and {A} drags {B.them} into the surf to put out the flames.',
  },
  // --- Tsunami (Volcanic Island; everyone runs up the slopes) ---
  {
    id: 'arena.tsunami-climb', ...h('tsunami'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: "{U} {U#scrambles|scramble} high up the volcano's slopes as the wave smashes the shore below.",
  },
  {
    id: 'arena.tsunami-watch', ...h('tsunami'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#watches|watch} the sea swallow the beach and the edge of the jungle.',
  },
  {
    id: 'arena.tsunami-battered', ...h('tsunami'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} caught by the edge of the wave and slammed against the rocks.',
  },
  {
    id: 'arena.tsunami-swept', ...h('tsunami'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'swept out to sea' }],
    text: '{A} {A#is|are} too slow, and the wave carries {A.them} out to sea.',
  },
  {
    id: 'arena.tsunami-gear', ...h('tsunami'), shape: 'unit', weight: 0.8, when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: null, item: 'anyItem' }],
    text: '{A} {A#reaches|reach} high ground, but the water tears {A.their} {item} away.',
  },
  {
    id: 'arena.tsunami-pull', ...h('tsunami'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }],
    text: '{B} is knocked flat by the water, and {A} hauls {B.them} up the slope by the collar.',
  },
  // --- Building Collapse (Flooded City) ---
  {
    id: 'arena.collapse-dodge', ...h('collapse'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#runs|run} as a tower comes down, and {U#reaches|reach} {zone} coated in dust.',
  },
  {
    id: 'arena.collapse-doorway', ...h('collapse'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#shelters|shelter} in a doorway while the ruins thunder down all around.',
  },
  {
    id: 'arena.collapse-pinned', ...h('collapse'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} pinned under falling debris and {A#drags|drag} {A.themself} free with a crushed leg.',
  },
  {
    id: 'arena.collapse-death', ...h('collapse'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'crushed by a falling building' }],
    text: '{A} {A#is|are} buried when a building comes down on top of {A.them}.',
  },
  {
    id: 'arena.collapse-dig', ...h('collapse'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }],
    text: '{B} is trapped under the rubble, and {A} digs {B.them} out with bare hands.',
  },
  // --- Storm Surge (Flooded City; everyone climbs to the rooftops) ---
  {
    id: 'arena.surge-climb', ...h('surge'), shape: 'unit', uSize: ANY, weight: 2,
    effects: [],
    text: '{U} {U#climbs|climb} onto the rooftops as the water swallows the streets below.',
  },
  {
    id: 'arena.surge-watch', ...h('surge'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#watches|watch} the storm drive the sea through the empty streets.',
  },
  {
    id: 'arena.surge-battered', ...h('surge'), shape: 'unit', weight: 1,
    effects: [{ kind: 'injure', who: 'A' }],
    text: '{A} {A#is|are} slammed against a wall by the rising water before reaching a fire escape.',
  },
  {
    id: 'arena.surge-swept', ...h('surge'), shape: 'unit', weight: 0.8,
    effects: [{ kind: 'kill', who: 'A', cause: 'swept away by the storm surge' }],
    text: '{A} {A#is|are} caught in the street when the surge arrives, and the water takes {A.them}.',
  },
  {
    id: 'arena.surge-gear', ...h('surge'), shape: 'unit', weight: 0.8, when: c => hasAnyItem(c.A),
    effects: [{ kind: 'take', from: 'A', to: null, item: 'anyItem' }],
    text: '{A} {A#reaches|reach} the rooftops, but the water tears {A.their} {item} away.',
  },
  {
    id: 'arena.surge-pull', ...h('surge'), shape: 'unit', uSize: GROUP, roles: A_B_IN_U, weight: 1,
    effects: [{ kind: 'injure', who: 'B' }],
    text: '{B} is knocked flat by the water, and {A} hauls {B.them} up a fire escape.',
  },
  // --- The arena shrinks (everyone starts at the Cornucopia) ---
  {
    id: 'arena.shrink-driven', ...h('convergence'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#is|are} driven back toward the Cornucopia by the closing walls.',
  },
  {
    id: 'arena.shrink-scan', ...h('convergence'), shape: 'unit', uSize: ANY, weight: 1,
    effects: [],
    text: '{U} {U#reaches|reach} the Cornucopia and {U#scans|scan} the clearing for enemies.',
  },
  {
    id: 'arena.shrink-hide', ...h('convergence'), shape: 'unit', weight: 0.6,
    effects: [],
    text: '{A} {A#hides|hide} inside the mouth of the Cornucopia itself, barely breathing.',
  },
  {
    id: 'arena.shrink-dig-in', ...h('convergence'), shape: 'unit', uSize: GROUP, weight: 0.8,
    effects: [],
    text: '{U} take up a defensive position behind the old supply crates.',
  },
  {
    id: 'arena.shrink-clash', ...h('convergence'), shape: 'meet', uSize: ANY, vSize: ANY, roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'V' }], weight: 2,
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'killed at the Cornucopia' }],
    text: 'Forced together at the Cornucopia, {U} and {V} finally fight. {A} kills {B}.',
  },
  {
    id: 'arena.shrink-faceoff', ...h('convergence'), shape: 'meet', uSize: ANY, vSize: ANY, weight: 0.6,
    effects: [],
    text: '{U} and {V} come face to face at the Cornucopia. Nobody blinks, and nobody moves.',
  },
];
