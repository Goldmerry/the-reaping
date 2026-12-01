import type { PhaseRecord, TimeOfDay } from '../engine/types';
import type { CastMember } from '../io/recording';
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

export function renderPhaseBody(rec: PhaseRecord, cast: CastMap): HTMLElement {
  return h('section', { class: 'phase' },
    rec.intro && h('p', { class: 'intro' }, rec.intro),
    h('ol', { class: 'events' },
      rec.sections.flatMap(s => s.actions).map((e, i) => {
        const died = e.deaths.length > 0;
        return h('li', { class: `event${died ? ' death' : ''}${e.participants.length > 3 ? ' crowd' : ''}`, style: { animationDelay: `${Math.min(i, 12) * 40}ms` } },
          h('div', { class: 'faces' }, e.participants.map(id => face(cast, id, { dead: e.deaths.includes(id), size: 'md' }))),
          h('p', null, died && h('span', { class: 'visually-hidden' }, 'Death: '), e.text));
      })));
}
