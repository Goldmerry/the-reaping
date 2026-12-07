/**
 * Frozen Wastes wording for shared templates, by template id. Each keeps the original's action,
 * roles and effects in the arena's terrain. `null` switches a template off here.
 */
export const FROZEN_TEXT: Record<string, string | null> = {
  // --- Opening (the Cornucopia stands on a frozen plain, not in a clearing) ---
  'opening.kill-throw': '{A} {A#hurls|hurl} {aItem} across the snow. It finds {B}, who falls and does not get up.',
  'opening.kill-chase': '{A} {A#snatches|snatch} {aItem}, chases {B} out across the snow and kills {B.them}, then disappears into {zone}.',
  // --- Flavor ---
  'flavor.rain': 'Sleet falls for hours, and {U} {U#is|are} soaked and miserable.',
  'flavor.climb-tree': '{A} {A#climbs|climb} a tall snowdrift to get a look at the arena.',
  'flavor.thicket': '{A} {A#hides|hide} behind a snowdrift and {A#waits|wait} for the danger {A.they} {A|imagines|imagine} to pass.',
  'flavor.heat': null,
  'flavor.rest-shade': '{U} {U#rests|rest} out of the wind, saving {U.their} strength.',
  'flavor.map': '{A} {A#scratches|scratch} a rough map of the arena into the snow.',
  // --- Survival ---
  'survival.forage': '{U} {U#strips|strip} the inner bark from a pine and {U#scrapes|scrape} together a bitter meal.',
  'survival.fish': '{U} {U#cuts|cut} a hole in the lake ice, {U#catches|catch} a few fish and {U#eats|eat} well for once.',
  'survival.spring': '{U} {U#finds|find} a spring bubbling up through the ice and {U#drinks|drink} {U.their} fill.',
  'survival.rainwater': '{U} {U#packs|pack} snow into a flask, {U#holds|hold} it close until it melts and {U#drinks|drink} every drop.',
  'survival.nuts': '{U} {U#cracks|crack} open a cache of pine cones and {U#eats|eat} the seeds inside.',
  'survival.test-berries': null,
  'survival.shelter': '{U} {U#digs|dig} a snow cave before dark.',
  'survival.dig-water': 'Desperate for water, {A} melts snow in {A.their} hands until there is a mouthful to drink.',
  'survival.hunger-pangs': 'Hunger gnaws at {A}. {A.They} {A|chews|chew} on a strip of leather just to quiet {A.their} stomach.',
  'survival.cave-corner': '{U} {U#settles|settle} into a dry corner of the ice caves, out of the wind.',
  'survival.hunt': '{A} {A#brings|bring} down a white hare with {A.their} {A.weapon} and {A#roasts|roast} it over a tiny fire.',
  'survival.river-wash': '{A} {A#breaks|break} the lake ice, {A#splashes|splash} {A.their} face and {A#drinks|drink} deeply.',
  // --- Items ---
  'items.craft-spear': '{A} {A#spends|spend} hours sharpening a long pine bough into a crude {item}.',
  'items.dead-tree-knife': '{A} {A#pries|pry} {aItem} out of the ice, where someone must have hidden it.',
  'items.tangled-bow': '{A} {A#finds|find} {aItem} and a handful of arrows frozen into a snowdrift.',
  'items.roots-medkit': '{A} {A#spots|spot} {aItem} half-buried in a snowdrift.',
  'items.lose-stream': '{A} {A#drops|drop} {A.their} {item} into a deep snowdrift and {A#loses|lose} it for good.',
  // --- Injury ---
  'injury.slope': '{A} {A#slips|slip} down an icy slope and {A#lands|land} hard at the edge of {zone}.',
  'injury.herbs': '{A} {A#finds|find} a clump of bitter lichen, chews it into a paste and packs {A.their} wound.',
  'injury.group-tend': "{A} {A#cleans|clean} {B}'s wounds with snowmelt warmed over a tiny fire.",
  // --- Social and combat ---
  'social.back-away': '{U} {U#spots|spot} {V} across the snow. Nobody wants a fight today, and {V} {V#backs|back} off toward {zone}.',
  'combat.bow-shot': '{A} {A#spots|spot} {B} across the snow, draws {A.their} bow and fires. The arrow flies true.',
  'combat.ledge': "{A} and {B} grapple on a narrow ice ledge high on the ridges. Only {A} is still standing when it's over.",
  'combat.river-struggle': '{A} and {B} struggle on the frozen lake until the ice gives way. Only {A} climbs out.',
  'combat.group-chase': '{U} chase {B} through the drifts. {B} escapes, wounded, and goes to ground in {zone}.',
  // --- Deaths ---
  'deaths.berries': 'Starving, {A} eats a handful of pale lichen scraped from the rocks. It is poisonous.',
  'deaths.current': '{A} {A#ventures|venture} out onto thin ice and {A#plunges|plunge} into the freezing water below.',
  'deaths.mire': '{A} {A#wanders|wander} onto a hidden crevasse in the snowfield and {A#drops|drop} out of sight.',
  'deaths.cave-in': 'A slab of ice breaks loose from the cave ceiling and falls on {A}.',
  'deaths.snake': null,
  'deaths.mine': '{A} {A#steps|step} on a pressure plate the Gamemakers buried under the snow.',
  // --- Hazards re-skinned: fog → Whiteout, mutts → White Wolves ---
  'arena.fog-flee': '{U} {U#feels|feel} {U.their} way out of the whiteout and {U#finds|find} shelter in {zone}.',
  'arena.fog-blisters': 'The whiteout catches {A} before {A.they} can reach {zone}, and frostbite turns {A.their} fingers white.',
  'arena.fog-death': '{A} {A#stumbles|stumble} blindly through the whiteout until the cold claims {A.them}.',
  'arena.fog-cloth': '{A} {A#digs|dig} into a snowbank and {A#waits|wait} out the whiteout, unable to see a thing.',
  'arena.fog-carry': '{B} collapses in the whiteout, and {A} carries {B.them} all the way to {zone}.',
  'arena.mutts-mauled': '{A} {A#is|are} mauled by a white wolf before scrambling onto a boulder out of reach.',
  'arena.mutts-killed': '{A} {A#is|are} run down by a pack of white wolves.',
  'arena.mutts-fight': '{A} {A#fights|fight} off a snarling white wolf with {A.their} {A.weapon}.',
  'arena.mutts-overrun': "The white wolves overrun the group's camp. {A} doesn't make it out.",
  'arena.shrink-scan': '{U} {U#reaches|reach} the Cornucopia and {U#scans|scan} the frozen plain for enemies.',
  'arena.freeze-burrow': '{U} {U#burrows|burrow} into a snowdrift and {U#waits|wait} out the cold.',
  // --- Encounters and follow-ups ---
  'approach.snap': 'The crunch of a boot breaking the snow crust gives {V} away, and {U} {U#turns|turn} toward the sound.',
  'approach.waterline': '{U} {U#reaches|reach} the edge of the frozen lake just as {V} {V#arrives|arrive}.',
  'approach.rain': 'Wind-driven snow masks every sound, and {U} {U#is|are} almost on top of {V} before anyone notices.',
  'aftermath.healing-moss': '{B} finds a patch of bitter lichen under the snow and packs {B.their} wound with it.',
  'followup.cover-tracks': '{U} {U#brushes|brush} away {U.their} tracks in the snow.',
  'followup.mud': '{U} {U#packs|pack} snow over {U.their} dark clothes for camouflage.',
  'followup.river-drink': "{U} {U#breaks|break} through the lake ice and {U#drinks|drink} while it's quiet.",
  'followup.lookout-tree': '{A} {A#climbs|climb} a snowbank to check whether anyone is following.',
};

/** Frozen Wastes wording for kill causes (shown on the Fallen and Stats screens). */
export const FROZEN_CAUSES: Record<string, string> = {
  'ate poisonous berries': 'ate poisonous lichen',
  'swallowed by a mire': 'fell into a crevasse',
  'choked by poison fog': 'lost in the whiteout',
  'killed by mutts': 'killed by white wolves',
  'chased down at the edge of the clearing': 'chased down in the snow',
};
