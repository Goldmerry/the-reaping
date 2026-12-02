import { pickLabel } from '../session/sponsors';
import type { PhaseRecord } from '../engine/types';
import { fallenOn } from '../session/session';
import { h } from './dom';
import { face, type CastMap, type SponsorTags } from './gameScreen';

export function cannonText(n: number): string {
  if (n === 0) return 'No cannons sound today.';
  if (n === 1) return 'One cannon shot sounds in the distance.';
  return `${n} cannon shots sound in the distance.`;
}

export function renderFallenBody(phases: PhaseRecord[], day: number, cast: CastMap, tags: SponsorTags = new Map()): HTMLElement {
  const fallen = fallenOn(phases, day);
  return h('section', { class: 'fallen' },
    h('h2', null, 'Fallen Tributes'),
    h('p', { class: 'cannons' }, cannonText(fallen.length)),
    fallen.length > 0 && h('div', { class: 'fallen-grid' },
      fallen.map((id, i) => {
        const c = cast.get(id);
        return h('div', { class: 'fallen-card', style: { animationDelay: `${i * 80}ms` } },
          face(cast, id, { dead: true, size: 'lg' }),
          h('div', { class: 'name' }, c?.name ?? '?'),
          h('p', { class: 'district' }, `District ${c?.district ?? '?'}`),
          tags.has(id) && h('p', { class: 'sponsor-note' }, pickLabel(tags.get(id)!)));
      })));
}
