/**
 * Flooded City wording for shared templates, by template id. Each keeps the original's action,
 * roles and effects in the arena's terrain. `null` switches a template off here.
 */
export const CITY_TEXT: Record<string, string | null> = {
  // --- Flavor ---
  'flavor.climb-tree': '{A} {A#climbs|climb} to the top floor of a ruined building to get a look at the arena.',
  'flavor.map': '{A} {A#scratches|scratch} a rough map of the arena into the dust.',
  // --- Survival ---
  'survival.fish': '{U} {U#catches|catch} fish in the flooded streets and {U#eats|eat} well for once.',
  'survival.cave-corner': '{U} {U#settles|settle} into a dry corner of the subway tunnels, out of the wind.',
  'survival.river-wash': '{A} {A#washes|wash} the grime from {A.their} face in rainwater pooled in the street and {A#drinks|drink} deeply.',
  'survival.shelter': '{U} {U#builds|build} a shelter from scrap metal before dark.',
  'survival.hunt': '{A} {A#brings|bring} down a pigeon with {A.their} {A.weapon} and {A#roasts|roast} it over a tiny fire.',
  // --- Items ---
  'items.hollow-log': '{A} {A#finds|find} {aItem} hidden inside an overturned bus.',
  'items.dead-tree-knife': '{A} {A#pries|pry} {aItem} out of a rusted locker where someone must have hidden it.',
  'items.roots-medkit': '{A} {A#spots|spot} {aItem} under the rubble of a collapsed shop.',
  'items.lose-stream': '{A} {A#loses|lose} {A.their} {item} while wading through a flooded street.',
  // --- Combat ---
  'combat.ledge': "{A} and {B} grapple at the edge of a rooftop. Only {A} is still standing when it's over.",
  'combat.river-struggle': '{A} and {B} struggle in the flooded streets. Only {A} climbs out.',
  // --- Deaths ---
  'deaths.current': '{A} {A#misjudges|misjudge} a flooded underpass and is dragged under by the current.',
  'deaths.cave-in': 'A section of tunnel ceiling gives way on top of {A}.',
  'deaths.mire': '{A} {A#steps|step} onto a rotten slab at the edge of the plaza and {A#drops|drop} into a flooded sinkhole.',
  'deaths.mine': '{A} {A#steps|step} on a pressure plate the Gamemakers buried under the rubble.',
  // --- Hazards re-skinned: fog → Toxic Smog, mutts → Rat Swarms ---
  'arena.fire-death': '{A} {A#is|are} trapped between the flames and a collapsed wall, and cannot escape the fire.',
  'arena.fog-flee': '{U} {U#flees|flee} the smog and {U#finds|find} clean air in {zone}.',
  'arena.fog-blisters': 'The smog catches {A} before {A.they} can reach {zone}, leaving {A.their} skin blistered and raw.',
  'arena.fog-death': '{A} {A#stumbles|stumble} blindly through the smog until {A.their} lungs give out.',
  'arena.fog-cloth': '{A} {A#soaks|soak} a strip of cloth and breathes through it, waiting out the smog with streaming eyes.',
  'arena.fog-carry': '{B} collapses in the smog, and {A} carries {B.them} all the way to {zone}.',
  'arena.mutts-mauled': '{A} {A#is|are} bitten all over by swarming rats before scrambling onto a car roof out of reach.',
  'arena.mutts-killed': '{A} {A#is|are} overwhelmed by a swarm of rats.',
  'arena.mutts-fight': '{A} {A#fights|fight} off a wave of rats with {A.their} {A.weapon}.',
  'arena.mutts-overrun': "The rats overrun the group's camp. {A} doesn't make it out.",
  // --- Encounters and follow-ups ---
  'approach.snap': 'A clatter of loose rubble gives {V} away, and {U} {U#turns|turn} toward the sound.',
  'followup.cover-tracks': '{U} {U#scuffs|scuff} out {U.their} footprints in the dust.',
  'followup.river-drink': "{U} {U#drinks|drink} rainwater from a flooded doorway while it's quiet.",
  'followup.lookout-tree': '{A} {A#climbs|climb} a fire escape to check whether anyone is following.',
};

/** Flooded City wording for kill causes (shown on the Fallen and Stats screens). */
export const CITY_CAUSES: Record<string, string> = {
  'pushed from a ledge': 'pushed from a rooftop',
  'crushed in a cave-in': 'crushed in a tunnel collapse',
  'swallowed by a mire': 'fell into a sinkhole',
  'choked by poison fog': 'choked by toxic smog',
  'killed by mutts': 'killed by rat swarms',
};
