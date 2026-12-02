import type { ArenaId, EventTemplate } from '../../types';
import { FROZEN_TEXT } from './frozen';
import { VOLCANIC_TEXT } from './volcanic';
import { CITY_TEXT } from './city';

/** Each arena's wording for shared templates, by template id (`null` switches a template off there). */
export const ARENA_TEXT: Record<ArenaId, Record<string, string | null>> = {
  wilds: {},
  frozen: FROZEN_TEXT,
  volcanic: VOLCANIC_TEXT,
  city: CITY_TEXT,
};

/** Attaches every arena's wording to its template as `arenaText`. */
export function withArenaText(templates: readonly EventTemplate[]): EventTemplate[] {
  return templates.map(t => {
    const arenaText: Partial<Record<ArenaId, string | null>> = { ...t.arenaText };
    for (const [arena, texts] of Object.entries(ARENA_TEXT) as [ArenaId, Record<string, string | null>][]) {
      if (t.id in texts) arenaText[arena] = texts[t.id] as string | null;
    }
    return Object.keys(arenaText).length > 0 ? { ...t, arenaText } : t;
  });
}
