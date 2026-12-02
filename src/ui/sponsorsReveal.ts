import type { RevealLine } from '../session/sponsors';
import { h } from './dom';
import { face, type CastMap } from './gameScreen';

/** The Sponsors: who called the victor, then how far every other pick got. */
export function renderSponsorsRevealBody(lines: RevealLine[], cast: CastMap): HTMLElement {
  const anyWon = lines.some(l => l.won);
  return h('section', { class: 'sponsors-reveal' },
    h('h2', null, 'Who called it?'),
    !anyWon && h('p', { class: 'nobody' }, 'Nobody saw that coming.'),
    h('ol', { class: 'reveal-lines' },
      lines.map((l, i) => h('li', { class: `reveal-line${l.won ? ' won' : ''}`, style: { animationDelay: `${i * 120}ms` } },
        face(cast, l.tributeId, { size: 'md', dead: !l.won }),
        h('span', { class: 'reveal-text' }, l.won ? `🏆 ${l.text}` : l.text)))));
}
