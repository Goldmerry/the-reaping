import { getStats } from '../engine/stats';
import { randomSeed } from '../engine/rng';
import { makeRecording, serializeRecording } from '../io/recording';
import { exportFile, safeFileName } from '../io/exportFile';
import {
  aliveAt, castOf, currentScreen, phasesOf, proceed, sessionScreens, skipPhase, skipToResults, startLive, stepsIn, type Screen, type Session,
} from '../session/session';
import { registerSessionRenderer, type AppCtx } from './app';
import { h, icon, ICONS } from './dom';
import { phaseHeading, renderPhaseBody, type CastMap } from './gameScreen';
import { renderFallenBody } from './fallenScreen';
import { renderTributesPanel } from './tributesPanel';
import { renderVictorBody } from './victorScreen';
import { renderStatsBody } from './statsScreen';

const ui = { rosterOpen: false, busy: false };

function statsOf(s: Session) {
  return s.kind === 'live' ? getStats(s.game) : s.recording.stats;
}

function exportRecording(s: Session, cast: CastMap): void {
  const rec = s.kind === 'live' ? makeRecording(s.game) : s.recording;
  const victor = cast.get(rec.stats.victorId)?.name ?? 'victor';
  exportFile(`${safeFileName(`${victor} victory`)}.recording.json`, serializeRecording(rec), 'application/json');
}

function header(s: Session, screen: Screen, remaining: number): HTMLElement {
  const phases = phasesOf(s);
  let kicker = '';
  let title = '';
  let special = false;
  if (screen.kind === 'phase') {
    ({ kicker, title, special } = phaseHeading(phases[screen.index]!));
  } else if (screen.kind === 'fallen') {
    kicker = `Day ${screen.day}`;
    title = phases.filter(p => p.day === screen.day).at(-1)?.time === 'night' ? 'Nightfall' : 'The Fallen';
  } else if (screen.kind === 'victor') {
    kicker = 'The Games are over';
    title = 'Victor';
    special = true;
  } else {
    kicker = 'The Games are over';
    title = 'Results';
  }
  return h('header', { class: 'game-header' },
    h('div', { class: 'game-header-inner' },
      h('div', null,
        h('p', { class: 'phase-kicker' }, kicker, s.kind === 'replay' && h('span', { class: 'badge' }, 'Replay')),
        h('h1', { class: `phase-title${special ? ' special' : ''}` }, title)),
      h('div', { class: 'remaining' }, h('strong', null, String(remaining)), h('span', null, 'remain'))));
}

export function renderSessionScreen(ctx: AppCtx): HTMLElement {
  const s = ctx.session!;
  const screens = sessionScreens(s);
  const screen = currentScreen(s);
  const castList = castOf(s);
  const cast: CastMap = new Map(castList.map(c => [c.id, c]));
  const alive = aliveAt(s, screen);
  const phases = phasesOf(s);

  const dead = new Set(castList.map(c => c.id).filter(id => !alive.has(id)));
  const go = (next: Session) => {
    const newScreen = next.cursor !== s.cursor;
    ctx.session = next;
    ctx.saveSession();
    ctx.rerender();
    if (newScreen) window.scrollTo?.(0, 0);
    else revealNewest();
  };
  const toSetup = (keep: boolean) => {
    ui.rosterOpen = false;
    if (keep) ctx.resumable = ctx.session;
    else ctx.setSession(null);
    ctx.session = null;
    ctx.show('setup');
  };

  let body: HTMLElement;
  if (screen.kind === 'phase') body = renderPhaseBody(phases[screen.index]!, cast, s.step ?? 0, dead);
  else if (screen.kind === 'fallen') body = renderFallenBody(phases, screen.day, cast);
  else if (screen.kind === 'victor') {
    body = renderVictorBody(statsOf(s), cast, {
      onStats: () => go(proceed(s)),
      onExport: () => exportRecording(s, cast),
      onPlayAgain: s.kind === 'live' ? () => { ctx.setSession(startLive(s.setup, randomSeed())); ctx.rerender(); window.scrollTo?.(0, 0); } : null,
      onSetup: () => toSetup(false),
    });
  } else body = renderStatsBody(statsOf(s), cast);

  const atEnd = screen.kind === 'victor' || screen.kind === 'stats';
  const nextKind = screens[s.cursor + 1]?.kind;
  const stepsLeft = screen.kind === 'phase' && (s.step ?? 0) < stepsIn(phases[screen.index]!) - 1;
  const proceedLabel = stepsLeft ? 'Continue' : nextKind === 'victor' ? 'Crown the victor' : 'Next';

  const footer = h('footer', { class: 'footer-bar' },
    h('div', { class: 'footer-inner' },
      h('div', { class: 'footer-left' },
        h('button', { type: 'button', class: 'btn ghost small to-setup', onclick: () => toSetup(!atEnd), title: atEnd ? 'Back to setup' : 'Back to setup (you can resume later)' }, icon(ICONS.back), 'Setup'),
        h('button', { type: 'button', class: 'btn small open-roster', onclick: () => { ui.rosterOpen = true; ctx.rerender(); } }, icon(ICONS.users), 'Tributes'),
        stepsLeft && h('button', { type: 'button', class: 'btn small skip-phase', title: 'Show the rest of this phase', onclick: () => go(skipPhase(s)) }, icon(ICONS.skip), 'Skip'),
        s.kind === 'replay' && !atEnd && h('button', { type: 'button', class: 'btn small ghost skip', onclick: () => go(skipToResults(s)) }, 'Skip to results')),
      screen.kind === 'stats'
        ? h('button', { type: 'button', class: 'btn primary export-recording', onclick: () => exportRecording(s, cast) }, icon(ICONS.download), 'Export recording')
        : !atEnd && h('button', {
          type: 'button', class: 'btn primary proceed',
          onclick: () => {
            // Guard against re-entrant double activation; always advance from the live session, never a stale capture.
            if (ui.busy || !ctx.session) return;
            ui.busy = true;
            let next: Session;
            try { next = proceed(ctx.session); } finally { ui.busy = false; }
            go(next);
          },
        }, proceedLabel, icon(ICONS.next))));

  const roster = ui.rosterOpen && renderTributesPanel(castList, alive, () => { ui.rosterOpen = false; ctx.rerender(); });

  return h('main', { class: 'screen session-screen' },
    header(s, screen, alive.size),
    body,
    footer,
    roster);
}

/** Brings the newest revealed section/action into view after a step. */
function revealNewest(): void {
  const items = document.querySelectorAll('.timeline li.just-revealed');
  const el = items[items.length - 1] as HTMLElement | undefined;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  el?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

registerSessionRenderer(renderSessionScreen);
