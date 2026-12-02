import type { CastMember } from '../io/recording';
import { h, icon, ICONS } from './dom';
import { face, sponsorTag, type CastMap, type SponsorTags } from './gameScreen';

/** Overlay listing every tribute by District. Shows only alive/dead as of the current screen. */
export function renderTributesPanel(cast: CastMember[], alive: Set<string>, onClose: () => void, tags: SponsorTags = new Map()): HTMLElement {
  const map: CastMap = new Map(cast.map(c => [c.id, c]));
  const byDistrict = new Map<number, CastMember[]>();
  for (const c of cast) byDistrict.set(c.district, [...(byDistrict.get(c.district) ?? []), c]);
  const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tributes' },
    h('div', { class: 'sheet' },
      h('div', { class: 'panel-head' },
        h('h3', null, `Tributes · ${alive.size} remain`),
        h('button', { type: 'button', class: 'icon-btn close-roster', title: 'Close', onclick: onClose }, icon(ICONS.x))),
      h('div', { class: 'roster' },
        [...byDistrict.entries()].sort((a, b) => a[0] - b[0]).map(([d, members]) =>
          h('div', { class: 'roster-district' },
            h('h4', null, `District ${d}`),
            h('div', { class: 'roster-row' },
              members.map(m => {
                const dead = !alive.has(m.id);
                return h('div', { class: `roster-item${dead ? ' dead' : ''}` }, face(map, m.id, { dead, size: 'md' }), m.name, sponsorTag(tags, m.id));
              })))))));
  overlay.addEventListener('click', e => { if (e.target === overlay) onClose(); });
  overlay.addEventListener('keydown', e => { if (e.key === 'Escape') onClose(); });
  return overlay;
}
