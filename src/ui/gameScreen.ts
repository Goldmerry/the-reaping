import type { ArenaId, PhaseRecord, SectionRecord, TimeOfDay } from '../engine/types';
import type { CastMember } from '../io/recording';
import { zoneName } from '../engine/arenas';
import { revealed } from '../session/session';
import { h } from './dom';
import { portrait } from './portrait';

export const TIME_LABEL: Record<TimeOfDay, string> = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };

export type CastMap = Map<string, CastMember>;

export function face(cast: CastMap, id: string, opts: { dead?: boolean; size?: 'sm' | 'md' | 'lg' | 'xl' } = {}): HTMLElement {
  const c = cast.get(id);
  const el = portrait(c?.image ?? null, c?.name ?? '?', id, { dead: opts.dead, size: opts.size === 'xl' ? 'lg' : opts.size });
  if (opts.size === 'xl') el.className = el.className.replace(/\blg\b/, 'xl');
  return el;
}

/** Title shown for a phase: the special title for the opening/arena/feast, otherwise the time of day. */
export function phaseHeading(rec: PhaseRecord): { kicker: string; title: string; special: boolean } {
  const kicker = `Day ${rec.day} · ${TIME_LABEL[rec.time]}`;
  return rec.mode === 'normal'
    ? { kicker: `Day ${rec.day}`, title: TIME_LABEL[rec.time], special: false }
    : { kicker, title: rec.title, special: true };
}

/** Who sponsors whom: tribute id → Sponsor names. Empty when there are no Sponsors. */
export type SponsorTags = Map<string, string[]>;

/** A small tag naming a tribute's Sponsors ("Priya, Jo"), or nothing. */
export function sponsorTag(tags: SponsorTags, id: string): HTMLElement | null {
  const names = tags.get(id);
  return names && names.length > 0 ? h('span', { class: 'sponsor-tag' }, names.join(', ')) : null;
}

/** "A, B and C" as nodes, each name followed by its Sponsor tag. */
function namesWithTags(ids: string[], cast: CastMap, tags: SponsorTags): (Node | string)[] {
  const out: (Node | string)[] = [];
  ids.forEach((id, i) => {
    if (i > 0) out.push(i === ids.length - 1 ? ' and ' : ', ');
    out.push(cast.get(id)?.name ?? '?');
    const tag = sponsorTag(tags, id);
    if (tag) out.push(' ', tag);
  });
  return out;
}

function sectionHeader(sec: SectionRecord, cast: CastMap, arena: ArenaId, dead: Set<string>, dying: Set<string>, tags: SponsorTags): HTMLElement {
  const names = (ids: string[]) => namesWithTags(ids, cast, tags);
  const faces = (ids: string[]) => h('span', { class: 'section-faces' }, ids.map(id => {
    const el = face(cast, id, { dead: dead.has(id), size: 'sm' });
    if (dying.has(id)) el.classList.add('dying');
    return el;
  }));
  if (sec.kind === 'encounter') {
    return h('div', { class: 'section-head' },
      faces(sec.sideA), h('span', { class: 'vs' }, 'VS'), faces(sec.sideB),
      h('span', { class: 'section-names' }, ...names(sec.sideA), ' vs ', ...names(sec.sideB)),
      h('span', { class: 'section-tag red' }, 'Encounter'));
  }
  return h('div', { class: 'section-head' },
    faces(sec.sideA),
    h('span', { class: 'section-names' }, ...names(sec.sideA)),
    sec.zone && h('span', { class: 'section-tag' }, zoneName(arena, sec.zone)));
}

/**
 * Renders a phase up to reveal `step`: earlier sections in full, the newest one with only its
 * revealed actions. `dead` holds tributes whose deaths have been revealed (portraits go grey).
 */
export function renderPhaseBody(
  rec: PhaseRecord, cast: CastMap, step: number, dead: Set<string>, arena: ArenaId, animate = true, tags: SponsorTags = new Map(),
): HTMLElement {
  const shown = revealed(rec, step);
  const visible = rec.sections.slice(0, shown.sections);
  return h('section', { class: 'phase' },
    rec.intro && h('p', { class: 'intro' }, rec.intro),
    rec.sections.length > 0 && h('p', { class: 'section-counter' }, `Section ${shown.sections} of ${rec.sections.length}`),
    h('div', { class: 'sections' },
      visible.map((sec, i) => {
        const newest = i === visible.length - 1;
        const actions = newest ? sec.actions.slice(0, shown.actionsInLast) : sec.actions;
        const lastAction = actions[actions.length - 1];
        const flash = animate && newest && !!lastAction && lastAction.deaths.length > 0;
        const dying = new Set(flash && lastAction ? lastAction.deaths : []);
        const cls = ['section', sec.kind === 'encounter' ? 'encounter' : '', animate && newest ? 'just-revealed' : '', flash ? 'flash' : '']
          .filter(Boolean).join(' ');
        return h('article', { class: cls },
          sectionHeader(sec, cast, arena, dead, dying, tags),
          h('ol', { class: 'timeline' },
            actions.map((a, j) => {
              const died = a.deaths.length > 0;
              const fresh = animate && newest && j === actions.length - 1;
              return h('li', { class: [died ? 'death' : '', fresh ? 'just-revealed' : ''].filter(Boolean).join(' ') || null },
                died && h('span', { class: 'visually-hidden' }, 'Death: '), a.text);
            })));
      })));
}
