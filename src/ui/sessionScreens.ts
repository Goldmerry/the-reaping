import { revealLines, sponsorsByTribute, type Sponsor } from '../session/sponsors';
import { renderSponsorsRevealBody } from './sponsorsReveal';
import { openSponsors } from './sponsorsScreen';
import { getStats } from '../engine/stats';
import { randomSeed } from '../engine/rng';
import { makeRecording, serializeRecording } from '../io/recording';
import { exportFile, safeFileName } from '../io/exportFile';
import {
  aliveAt, arenaOf, castOf, sponsorsOf, currentScreen, phasesOf, proceed, sessionScreens, skipPhase, skipToResults, startLive, stepsIn, type Screen, type Session,
} from '../session/session';
import { registerSessionRenderer, type AppCtx } from './app';
import { h, icon, ICONS } from './dom';
import { phaseHeading, renderPhaseBody, type CastMap } from './gameScreen';
import { renderFallenBody } from './fallenScreen';
import { renderTributesPanel } from './tributesPanel';
import { renderVictorBody } from './victorScreen';
import { renderStatsBody } from './statsScreen';
import { AutoplayController, SPEEDS, STEP_MS } from './autoplay';

const ui = { rosterOpen: false, busy: false, lastRemain: -1, lastCursor: -1, lastGames: null as object | null, lastStepKey: '' };

/** The context autoplay ticks act on (the last one rendered). */
let activeCtx: AppCtx | null = null;
const autoplay = new AutoplayController(() => {
  const ctx = activeCtx;
  if (ctx && ctx.view === 'session' && ctx.session && ctx.prefs.autoplay && !ui.rosterOpen) advance(ctx);
});

/** One step forward (tap or autoplay tick): reveals the next step or moves to the next screen. */
function advance(ctx: AppCtx): void {
  if (ui.busy || !ctx.session) return;
  ui.busy = true;
  let next: Session;
  const prev = ctx.session;
  try { next = proceed(prev); } finally { ui.busy = false; }
  ctx.session = next;
  ctx.saveSession();
  ctx.rerender();
  if (next.cursor !== prev.cursor) window.scrollTo?.(0, 0);
  else revealNewest();
}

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
  } else if (screen.kind === 'sponsors') {
    kicker = 'The Games are over';
    title = 'The Sponsors';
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
  // A different Games (new start, Play again, another recording) starts with fresh screen state.
  const games = s.kind === 'live' ? s.game : s.recording;
  if (ui.lastGames !== games) {
    ui.lastGames = games;
    ui.rosterOpen = false;
    ui.lastRemain = -1;
    ui.lastCursor = -1;
    ui.lastStepKey = '';
  }
  // Reveal animations play only when the step actually changed (not when closing a panel or changing settings).
  const stepKey = `${s.cursor}:${s.step ?? 0}`;
  const animate = stepKey !== ui.lastStepKey;
  ui.lastStepKey = stepKey;
  const screens = sessionScreens(s);
  const screen = currentScreen(s);
  const castList = castOf(s);
  const cast: CastMap = new Map(castList.map(c => [c.id, c]));
  const alive = aliveAt(s, screen);
  const phases = phasesOf(s);

  const dead = new Set(castList.map(c => c.id).filter(id => !alive.has(id)));
  const sponsors = sponsorsOf(s);
  const tags = sponsorsByTribute(sponsors);
  const go = (next: Session) => {
    const newScreen = next.cursor !== s.cursor;
    ctx.session = next;
    ctx.saveSession();
    ctx.rerender();
    if (newScreen) window.scrollTo?.(0, 0);
    else revealNewest();
  };
  const toSetup = (keep: boolean) => {
    autoplay.cancel();
    ui.rosterOpen = false;
    if (keep) ctx.resumable = ctx.session;
    else ctx.setSession(null);
    ctx.session = null;
    ctx.show('setup');
  };

  let body: HTMLElement;
  if (screen.kind === 'phase') body = renderPhaseBody(phases[screen.index]!, cast, s.step ?? 0, dead, arenaOf(s), animate, tags);
  else if (screen.kind === 'fallen') body = renderFallenBody(phases, screen.day, cast, tags);
  else if (screen.kind === 'victor') {
    body = renderVictorBody(statsOf(s), cast, arenaOf(s), {
      onStats: () => go(proceed(s)),
      statsLabel: sponsors.length > 0 ? 'The Sponsors' : 'View stats',
      onExport: () => exportRecording(s, cast),
      onPlayAgain: s.kind === 'live' ? () => {
        autoplay.cancel();
        if (ctx.prefs.sponsors) { openSponsors(ctx, s.setup, s); return; }
        ctx.setSession(startLive(s.setup, randomSeed())); ctx.rerender(); window.scrollTo?.(0, 0);
      } : null,
      onSetup: () => toSetup(false),
    });
  } else if (screen.kind === 'sponsors') body = renderSponsorsRevealBody(revealLines(sponsors, statsOf(s), cast), cast);
  else body = renderStatsBody(statsOf(s), cast, arenaOf(s));

  const atEnd = screen.kind === 'victor' || screen.kind === 'sponsors' || screen.kind === 'stats';
  const nextKind = screens[s.cursor + 1]?.kind;
  const stepsLeft = screen.kind === 'phase' && (s.step ?? 0) < stepsIn(phases[screen.index]!) - 1;
  const proceedLabel = stepsLeft ? 'Continue' : nextKind === 'victor' ? 'Crown the victor' : nextKind === 'stats' ? 'View stats' : 'Next';

  const footer = h('footer', { class: 'footer-bar' },
    h('div', { class: 'footer-inner' },
      h('div', { class: 'footer-left' },
        h('button', { type: 'button', class: 'btn ghost small to-setup', onclick: () => toSetup(!atEnd), title: atEnd ? 'Back to setup' : 'Back to setup (you can resume later)' }, icon(ICONS.back), 'Setup'),
        h('button', { type: 'button', class: 'btn small open-roster', onclick: () => { ui.rosterOpen = true; ctx.rerender(); } }, icon(ICONS.users), 'Tributes'),
        stepsLeft && h('button', { type: 'button', class: 'btn small skip-phase', title: 'Show the rest of this phase', onclick: () => go(skipPhase(s)) }, icon(ICONS.skip), 'Skip'),
        s.kind === 'replay' && !atEnd && h('button', { type: 'button', class: 'btn small ghost skip', onclick: () => go(skipToResults(s)) }, 'Skip to results')),
      screen.kind === 'stats'
        ? h('button', { type: 'button', class: 'btn primary export-recording', onclick: () => exportRecording(s, cast) }, icon(ICONS.download), 'Export recording')
        : screen.kind === 'sponsors'
          ? h('button', { type: 'button', class: 'btn primary proceed', onclick: () => go(proceed(s)) }, proceedLabel, icon(ICONS.next))
        : !atEnd && h('div', { class: 'footer-right' },
          h('div', { class: 'autoplay-controls' },
            h('button', {
              type: 'button', class: `btn small autoplay-toggle${ctx.prefs.autoplay ? ' active' : ''}`, 'aria-pressed': String(ctx.prefs.autoplay),
              title: 'Reveal steps automatically', onclick: () => { ctx.prefs = { ...ctx.prefs, autoplay: !ctx.prefs.autoplay }; ctx.savePrefs(); ctx.rerender(); },
            }, icon(ICONS.play), 'Autoplay'),
            ctx.prefs.autoplay && h('div', { class: 'segmented speed', role: 'group', 'aria-label': 'Autoplay speed' },
              SPEEDS.map(sp => h('button', {
                type: 'button', class: `speed-${sp.value}${ctx.prefs.speed === sp.value ? ' on' : ''}`, 'aria-pressed': String(ctx.prefs.speed === sp.value),
                onclick: () => { ctx.prefs = { ...ctx.prefs, speed: sp.value }; ctx.savePrefs(); ctx.rerender(); },
              }, sp.label)))),
          h('button', {
            // Always advances from the current session (never a stale capture); guarded against re-entry.
            type: 'button', class: 'btn primary proceed', onclick: () => advance(ctx),
          }, proceedLabel, icon(ICONS.next)))));

  const roster = ui.rosterOpen && renderTributesPanel(castList, alive, () => { ui.rosterOpen = false; ctx.rerender(); }, tags);

  // Autoplay: exactly one pending tick, rescheduled on every render; never on Victor/Stats or with the roster open.
  activeCtx = ctx;
  autoplay.cancel();
  if (ctx.prefs.autoplay && !ui.rosterOpen && (screen.kind === 'phase' || screen.kind === 'fallen')) {
    autoplay.schedule(STEP_MS[ctx.prefs.speed] * (screen.kind === 'fallen' ? 2 : 1));
  }

  // The "remain" counter pulses when it drops within the same session.
  const ticked = ui.lastRemain > alive.size && ui.lastCursor >= 0;
  ui.lastRemain = alive.size;
  ui.lastCursor = s.cursor;
  const head = header(s, screen, alive.size);
  if (ticked) head.querySelector('.remaining strong')?.classList.add('tick');

  const strip = sponsors.length > 0 && (screen.kind === 'phase' || screen.kind === 'fallen') && sponsorStrip(sponsors, cast, alive);

  return h('main', { class: 'screen session-screen' },
    head,
    strip,
    body,
    footer,
    roster);
}

/** One chip per Sponsor: their pick, and whether it's still alive as far as the viewer has seen. */
function sponsorStrip(sponsors: Sponsor[], cast: CastMap, alive: Set<string>): HTMLElement {
  return h('div', { class: 'sponsor-strip', role: 'group', 'aria-label': 'Sponsors' },
    sponsors.map(sp => {
      const out = !alive.has(sp.tributeId);
      const tribute = cast.get(sp.tributeId)?.name ?? '?';
      const state = out ? 'out of the Games' : 'still in the Games';
      // The tribute name truncates on its own, so the ✕ / ● at the end is never clipped.
      return h('span', { class: `sponsor-chip ${out ? 'out' : 'alive'}`, title: `${tribute} is ${state}`, 'aria-label': `${sp.name} backs ${tribute}, ${state}` },
        h('strong', null, sp.name), ' → ', h('span', { class: 'chip-name' }, tribute), h('span', { class: 'chip-state', 'aria-hidden': 'true' }, out ? '✕' : '●'));
    }));
}

/** Brings the newest revealed section/action into view after a step. */
function revealNewest(): void {
  const items = document.querySelectorAll('.timeline li.just-revealed');
  const el = items[items.length - 1] as HTMLElement | undefined;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  el?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

registerSessionRenderer(renderSessionScreen);
