import type { Activity, EventTemplate } from './types';

const cache = new WeakMap<EventTemplate, ReadonlySet<Activity>>();

/**
 * Every activity an action counts as: its own `activities`, plus eating and drinking (from eat,
 * drink, or using up food or water), tending a wound (heal) and sponsor gifts (the sponsor tag).
 */
export function activitiesOf(t: EventTemplate): ReadonlySet<Activity> {
  let set = cache.get(t);
  if (set) return set;
  const out = new Set<Activity>(t.activities ?? []);
  for (const e of t.effects) {
    if (e.kind === 'eat' || (e.kind === 'consume' && e.item === 'food')) out.add('eat');
    if (e.kind === 'drink' || (e.kind === 'consume' && e.item === 'water')) out.add('drink');
    if (e.kind === 'heal') out.add('tend');
  }
  if (t.tags?.includes('sponsor')) out.add('sponsor');
  set = out;
  cache.set(t, set);
  return set;
}

/** True if the action repeats something already done this turn. */
export const repeatsActivity = (t: EventTemplate, done: ReadonlySet<Activity>) => {
  for (const a of activitiesOf(t)) if (done.has(a)) return true;
  return false;
};

/** A whole-night action (sleeping, shivering, keeping watch) is the last thing a unit does that night. */
export const endsNight = (t: EventTemplate) => activitiesOf(t).has('night');
