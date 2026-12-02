import type { ArenaId } from '../engine/types';
import { ARENAS } from '../engine/arenas';
import type { GameStats } from '../engine/stats';
import { h, icon, ICONS } from './dom';
import { face, type CastMap } from './gameScreen';

export interface VictorActions {
  onExport: () => void;
  onPlayAgain: (() => void) | null;
  onStats: () => void;
  /** The main button's label: 'The Sponsors' when there are Sponsors, otherwise 'View stats'. */
  statsLabel: string;
  onSetup: () => void;
}

export function renderVictorBody(stats: GameStats, cast: CastMap, arena: ArenaId, actions: VictorActions): HTMLElement {
  const v = cast.get(stats.victorId);
  const p = stats.placements[0];
  return h('section', { class: 'victor' },
    h('p', { class: 'kicker' }, 'Victor of the Games'),
    face(cast, stats.victorId, { size: 'xl' }),
    h('h2', null, v?.name ?? '?'),
    h('p', { class: 'muted' }, `District ${v?.district ?? '?'}`),
    h('p', { class: 'muted arena-line' }, `Arena: ${ARENAS[arena].name}`),
    h('div', { class: 'victor-stats' },
      h('div', null, h('strong', null, String(p?.kills ?? 0)), h('span', null, p?.kills === 1 ? 'Kill' : 'Kills')),
      h('div', null, h('strong', null, String(p?.daysSurvived ?? stats.days)), h('span', null, 'Days survived'))),
    h('div', { class: 'victor-actions' },
      h('button', { type: 'button', class: 'btn primary view-stats', onclick: actions.onStats }, icon(ICONS.chart), actions.statsLabel),
      h('button', { type: 'button', class: 'btn export-recording', onclick: actions.onExport }, icon(ICONS.download), 'Export recording'),
      actions.onPlayAgain && h('button', { type: 'button', class: 'btn play-again', onclick: actions.onPlayAgain }, icon(ICONS.dice), 'Play again'),
      h('button', { type: 'button', class: 'btn ghost back-to-setup', onclick: actions.onSetup }, icon(ICONS.back), 'Back to setup')));
}
