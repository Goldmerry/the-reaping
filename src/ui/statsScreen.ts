import { creditLine } from './credit';
import type { ArenaId } from '../engine/types';
import { ARENAS } from '../engine/arenas';
import type { AllianceEnd } from '../engine/types';
import type { GameStats } from '../engine/stats';
import { capitalizeFirst, nameList } from '../engine/text';
import { h } from './dom';
import { face, TIME_LABEL, type CastMap } from './gameScreen';

const ENDINGS: Record<AllianceEnd, string> = {
  split: 'Went their separate ways',
  quarrel: 'Fell apart in a quarrel',
  betrayal: 'Ended in betrayal',
  death: 'Ended when its members fell',
  final: 'Broke apart for the finale',
};

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
};

export function renderStatsBody(stats: GameStats, cast: CastMap, arena: ArenaId): HTMLElement {
  const name = (id: string | null) => (id ? cast.get(id)?.name ?? '?' : '');
  return h('section', { class: 'stats' },
    h('h2', null, 'Final standings'),
    h('p', { class: 'muted arena-line' }, `Arena: ${ARENAS[arena].name}`),
    h('ol', { class: 'placements' },
      stats.placements.map(p => {
        const c = cast.get(p.id);
        const detail = p.place === 1
          ? `District ${c?.district} · Victor`
          : `District ${c?.district} · ${capitalizeFirst(p.cause ?? 'unknown')}${p.killerId ? ` (${name(p.killerId)})` : ''} · Day ${p.day} ${p.time ? TIME_LABEL[p.time].toLowerCase() : ''}`;
        return h('li', { class: `placement${p.place === 1 ? ' first' : ''}` },
          h('span', { class: 'place', title: `${ordinal(p.place)} place` }, String(p.place)),
          face(cast, p.id, { dead: p.place !== 1, size: 'sm' }),
          h('div', { class: 'who' },
            h('strong', null, c?.name ?? '?'),
            h('small', null, detail),
            h('small', { class: 'survived' }, `Survived ${p.daysSurvived} ${p.daysSurvived === 1 ? 'day' : 'days'}`)),
          h('div', { class: 'kills' }, h('strong', null, String(p.kills)), p.kills === 1 ? 'kill' : 'kills'));
      })),
    h('h2', null, 'Alliances'),
    stats.alliances.length === 0
      ? h('p', { class: 'muted' }, 'Nobody trusted anybody. No alliances were formed.')
      : h('ul', { class: 'alliances' },
        stats.alliances.map(a => h('li', null,
          h('strong', null, nameList(a.members.map(id => name(id)))),
          h('small', null,
            `Formed Day ${a.formedDay} ${TIME_LABEL[a.formedTime].toLowerCase()} · `,
            a.ended ? `${ENDINGS[a.ended.reason]} on Day ${a.ended.day}` : 'Lasted to the end')))),
    creditLine());
}
