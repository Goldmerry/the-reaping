import type { Setup } from '../engine/types';
import { randomSeed } from '../engine/rng';
import { castFromState } from '../io/recording';
import { beginLive, prepareGame, type Session } from '../session/session';
import { MAX_SPONSOR_NAME, MAX_SPONSORS, validateRoster, type SponsorRow } from '../session/sponsors';
import type { AppCtx } from './app';
import { h, icon, ICONS } from './dom';
import { face, type CastMap } from './gameScreen';

/**
 * Opens Choose your Sponsors: builds the Games (so random names are resolved) without playing a phase.
 * `returnTo` is the finished session to go back to (Play again), or null when coming from setup.
 * Nothing here is saved: a reload returns to setup.
 */
export function openSponsors(ctx: AppCtx, setup: Setup, returnTo: Session | null): void {
  const names = ctx.prefs.sponsorNames;
  const rows: SponsorRow[] = names.length > 0 ? names.map(name => ({ name, tributeId: null })) : [{ name: '', tributeId: null }];
  ctx.pending = { ...prepareGame(setup, randomSeed()), rows, selected: 0, returnTo };
  ctx.show('sponsors');
}

export function renderSponsorsScreen(ctx: AppCtx): HTMLElement {
  const p = ctx.pending;
  if (!p) return h('main', { class: 'screen' });
  const cast: CastMap = new Map(castFromState(p.game).map(c => [c.id, c]));
  /** Rebuilds the screen, then puts keyboard focus back where it was (the whole screen is replaced). */
  const rerender = (focusSelector?: string) => {
    ctx.rerender();
    if (focusSelector) (document.querySelector(`.sponsors-screen ${focusSelector}`) as HTMLElement | null)?.focus();
  };
  const headingText = () => {
    const name = p.rows[p.selected]?.name.trim();
    return name ? `${name} sponsors…` : 'Tap a tribute to sponsor';
  };
  const heading = h('h3', { class: 'pick-heading' }, headingText());

  const finish = (session: Session | null) => {
    ctx.pending = null;
    if (session) ctx.setSession(session);
    ctx.show(ctx.session ? 'session' : 'setup');
  };
  const begin = () => {
    const check = validateRoster(p.rows);
    if (check.problems.length > 0 || check.sponsors.length === 0) return;
    ctx.prefs.sponsorNames = p.rows.map(r => r.name.trim()).filter(n => n.length > 0);
    ctx.savePrefs();
    finish(beginLive(p, check.sponsors));
  };
  const skip = () => finish(beginLive(p));
  const back = () => {
    ctx.pending = null;
    if (p.returnTo) {
      ctx.session = p.returnTo;
      ctx.show('session');
    } else ctx.show('setup');
  };

  const beginBtn = h('button', { type: 'button', class: 'btn primary begin-sponsored', onclick: begin }, icon(ICONS.play), 'Begin the Games');
  // One polite live region for every problem; the per-row messages are visual only.
  const problemsList = h('ul', { class: 'problems', 'aria-live': 'polite' });
  const rowsEl = h('div', { class: 'sponsor-rows' });

  /** Updates validation messages and the Begin button in place, so typing keeps focus. */
  const refresh = () => {
    const check = validateRoster(p.rows);
    (beginBtn as HTMLButtonElement).disabled = check.problems.length > 0 || check.sponsors.length === 0;
    problemsList.replaceChildren(...[...new Set(check.problems)].map(x => h('li', null, x)));
    rowsEl.querySelectorAll('.sponsor-row').forEach((row, i) => {
      const msg = row.querySelector('.row-problem')!;
      msg.textContent = check.rowProblems[i] ?? '';
    });
  };

  p.rows.forEach((row, i) => {
    const input = h('input', {
      class: 'sponsor-name', type: 'text', value: row.name, maxlength: String(MAX_SPONSOR_NAME + 8),
      placeholder: 'Sponsor name', 'aria-label': `Sponsor ${i + 1} name`,
    }) as HTMLInputElement;
    input.addEventListener('input', () => {
      row.name = input.value;
      if (p.selected === i) heading.textContent = headingText();
      refresh();
    });
    input.addEventListener('focus', () => {
      if (p.selected === i) return;
      p.selected = i;
      // The grid and heading follow the selected row; rebuild, then keep typing where the user was.
      rerender(`.sponsor-row:nth-child(${i + 1}) input.sponsor-name`);
    });
    const picked = row.tributeId ? cast.get(row.tributeId) : undefined;
    const summary = picked
      ? h('span', { class: 'pick-summary picked' }, face(cast, picked.id, { size: 'sm' }),
        h('span', null, h('strong', null, picked.name), ` · District ${picked.district}`))
      : h('span', { class: 'pick-summary muted' }, 'Sitting out · tap a tribute to sponsor');
    const remove = h('button', {
      type: 'button', class: 'icon-btn remove-sponsor', title: 'Remove this Sponsor',
      onclick: (e: Event) => {
        e.stopPropagation();
        p.rows.splice(i, 1);
        if (p.rows.length === 0) p.rows.push({ name: '', tributeId: null });
        // Keep the same person selected when a row above them goes.
        if (i < p.selected) p.selected--;
        p.selected = Math.min(p.selected, p.rows.length - 1);
        rerender();
      },
    }, icon(ICONS.x));
    const el = h('div', { class: `sponsor-row${p.selected === i ? ' selected' : ''}` },
      h('div', { class: 'sponsor-row-main' }, input, summary, remove),
      h('p', { class: 'row-problem' }));
    el.addEventListener('click', e => {
      if (e.target === input || p.selected === i) return;
      p.selected = i;
      rerender();
    });
    rowsEl.append(el);
  });

  const add = h('button', {
    type: 'button', class: 'btn add-sponsor', disabled: p.rows.length >= MAX_SPONSORS,
    onclick: () => { p.rows.push({ name: '', tributeId: null }); p.selected = p.rows.length - 1; rerender(); },
  }, '+ Add a Sponsor');

  const selectedRow = p.rows[p.selected];
  const grid = h('div', { class: 'pick-grid' },
    [...cast.values()].map(c => h('button', {
      type: 'button', class: `pick-tribute${selectedRow?.tributeId === c.id ? ' chosen' : ''}`, 'data-id': c.id,
      'aria-pressed': String(selectedRow?.tributeId === c.id),
      onclick: () => {
        const row = p.rows[p.selected];
        if (!row) return;
        row.tributeId = row.tributeId === c.id ? null : c.id;
        rerender(`button.pick-tribute[data-id="${c.id}"]`);
      },
    }, face(cast, c.id, { size: 'md' }), h('span', { class: 'name' }, c.name), h('span', { class: 'district muted' }, `District ${c.district}`))));

  const screen = h('main', { class: 'screen sponsors-screen' },
    h('header', { class: 'app-header' },
      h('h1', null, 'Choose your ', h('span', null, 'Sponsors')),
      h('p', { class: 'muted' }, 'Each Sponsor backs one tribute. Leave a Sponsor without a pick to sit this Games out.')),
    h('section', { class: 'panel' }, rowsEl, add),
    h('section', { class: 'panel' },
      heading,
      grid),
    h('div', { class: 'start-bar sponsors-bar' },
      problemsList,
      h('div', { class: 'sponsors-actions' },
        h('button', { type: 'button', class: 'btn ghost back-from-sponsors', onclick: back }, icon(ICONS.back), 'Back'),
        h('button', { type: 'button', class: 'btn skip-sponsors', onclick: skip }, 'Skip'),
        beginBtn)));
  refresh();
  return screen;
}
