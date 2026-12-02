/**
 * Volcanic Island wording for shared templates, by template id. Each keeps the original's action,
 * roles and effects in the arena's terrain. `null` switches a template off here.
 */
export const VOLCANIC_TEXT: Record<string, string | null> = {
  'opening.frozen': '{A} {A#stands|stand} rooted to {A.their} platform for a long moment before bolting toward {zone}.',
  // --- Survival ---
  'survival.fish': '{U} {U#catches|catch} crayfish in the warm pools of the springs and {U#eats|eat} well for once.',
  'survival.river-wash': '{A} {A#washes|wash} the ash from {A.their} face at the springs and {A#drinks|drink} deeply.',
  'survival.cave-corner': '{U} {U#settles|settle} into a cool corner of the lava tubes, out of the wind.',
  'survival.hunt': '{A} {A#brings|bring} down a wild pig with {A.their} {A.weapon} and {A#roasts|roast} it over a tiny fire.',
  // --- Items ---
  'items.lose-stream': '{A} {A#loses|lose} {A.their} {item} while scrambling over loose volcanic rock.',
  // --- Combat ---
  'combat.ledge': "{A} and {B} grapple on a narrow ledge high on the volcano's slopes. Only {A} is still standing when it's over.",
  'combat.river-struggle': '{A} and {B} struggle in the steaming pools of the springs. Only {A} climbs out.',
  // --- Deaths ---
  'deaths.current': '{A} {A#slips|slip} into a scalding pool at the springs and cannot climb out.',
  'deaths.mire': '{A} {A#wanders|wander} into quicksand at the edge of the beach and cannot pull {A.themself} free.',
  'deaths.cave-in': 'A section of lava tube ceiling gives way on top of {A}.',
  // --- Hazards re-skinned: fog → Ash Cloud ---
  'arena.fog-flee': '{U} {U#flees|flee} the ash cloud and {U#finds|find} clean air in {zone}.',
  'arena.fog-blisters': 'The ash cloud catches {A} before {A.they} can reach {zone}, leaving {A.their} eyes and throat raw.',
  'arena.fog-death': '{A} {A#stumbles|stumble} blindly through the falling ash until {A.their} lungs give out.',
  'arena.fog-cloth': '{A} {A#soaks|soak} a strip of cloth and breathes through it, waiting out the ash with streaming eyes.',
  'arena.fog-carry': '{B} collapses in the ash cloud, and {A} carries {B.them} all the way to {zone}.',
  // --- Follow-ups ---
  'followup.river-drink': "{U} {U#drinks|drink} from the springs while it's quiet.",
};

/** Volcanic Island wording for kill causes (shown on the Fallen and Stats screens). */
export const VOLCANIC_CAUSES: Record<string, string> = {
  'drowned': 'scalded in a hot spring',
  'swallowed by a mire': 'swallowed by quicksand',
  'choked by poison fog': 'choked on volcanic ash',
};
