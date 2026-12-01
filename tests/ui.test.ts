// @vitest-environment happy-dom
import { test, expect } from 'vitest';
import { portrait, placeholderAvatar } from '../src/ui/portrait';
import { mountApp } from '../src/ui/app';
import { handleImportText, handleRecordingText } from '../src/ui/setupScreen';
import { openStore } from '../src/io/persist';
import { makeRecording, serializeRecording } from '../src/io/recording';
import { advance, newGame } from '../src/engine/game';
import { defaultSetup } from '../src/engine/setup';

async function mount() {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const ctx = await mountApp(root, await openStore());
  return { root, ctx };
}
const cards = (root: HTMLElement) => root.querySelectorAll('.tribute-card');
function change(el: Element, value: string, event = 'change') {
  (el as HTMLInputElement | HTMLSelectElement).value = value;
  el.dispatchEvent(new Event(event, { bubbles: true }));
}

test('portrait falls back to placeholder on image error', () => {
  const el = portrait({ kind: 'url', url: 'https://example.invalid/broken.png' }, 'Ava Lee', 't0');
  const img = el.querySelector('img')!;
  expect(img.getAttribute('src')).toBe('https://example.invalid/broken.png');
  img.dispatchEvent(new Event('error'));
  expect(img.getAttribute('src')!.startsWith('data:image/svg+xml')).toBe(true);
});

test('placeholderAvatar uses initials', () => {
  const svg = decodeURIComponent(placeholderAvatar('Ava Lee', 'k').split(',')[1]!);
  expect(svg).toContain('>AL<');
  const one = decodeURIComponent(placeholderAvatar('kai', 'k').split(',')[1]!);
  expect(one).toContain('>K<');
});

test('setup screen renders 24 cards by default', async () => {
  const { root } = await mount();
  expect(cards(root)).toHaveLength(24);
  expect(root.querySelectorAll('.district')).toHaveLength(12);
});

test('changing districts to 3 renders 6 cards and keeps first names', async () => {
  const { root, ctx } = await mount();
  change(root.querySelector('.tribute-card input.name')!, 'Ava', 'input');
  change(root.querySelector('select[name="districts"]')!, '3');
  expect(cards(root)).toHaveLength(6);
  expect((root.querySelector('.tribute-card input.name') as HTMLInputElement).value).toBe('Ava');
  expect(ctx.setup.tributes[0]![0]!.name).toBe('Ava');
});

test('Start is disabled for 1 × 1', async () => {
  const { root } = await mount();
  change(root.querySelector('select[name="districts"]')!, '1');
  change(root.querySelector('select[name="per"]')!, '1');
  expect((root.querySelector('button.start') as HTMLButtonElement).disabled).toBe(true);
  expect(root.textContent).toContain('at least 2 tributes');
});

test('import of a recording file into setup shows the error and keeps setup', async () => {
  const { root, ctx } = await mount();
  change(root.querySelector('.tribute-card input.name')!, 'Keep Me', 'input');
  const g = newGame(defaultSetup(), 3);
  while (!g.over) advance(g);
  await handleImportText(ctx, serializeRecording(makeRecording(g)));
  expect(root.textContent).toContain("This file isn't a setup.");
  expect(ctx.setup.tributes[0]![0]!.name).toBe('Keep Me');
});

test('randomize all fills every name', async () => {
  const { root, ctx } = await mount();
  (root.querySelector('button.randomize-all') as HTMLButtonElement).click();
  expect(ctx.setup.tributes.flat().every(t => t.name.length > 0)).toBe(true);
  expect((root.querySelector('.tribute-card input.name') as HTMLInputElement).value).toBe(ctx.setup.tributes[0]![0]!.name);
});

// ---------- Session screens ----------
import '../src/ui/sessionScreens';
import { cannonText } from '../src/ui/fallenScreen';
import { aliveAt, currentScreen, type Session } from '../src/session/session';

const click = (root: HTMLElement, selector: string) => (root.querySelector(selector) as HTMLButtonElement).click();
/** Taps Proceed until the screen title changes (phases now reveal over several steps). */
function nextScreen(root: HTMLElement) {
  const before = root.querySelector('.phase-title')?.textContent;
  for (let i = 0; i < 200; i++) {
    click(root, 'button.proceed');
    if (root.querySelector('.phase-title')?.textContent !== before) return;
  }
  throw new Error('screen never changed');
}

async function startGame() {
  const m = await mount();
  click(m.root, 'button.start');
  return m;
}

test('proceed button advances and renders the next screen', async () => {
  const { root } = await startGame();
  expect(root.querySelector('.phase-title')!.textContent).toBe('The Cornucopia');
  expect(root.querySelectorAll('.event').length).toBeGreaterThan(0);
  nextScreen(root);
  expect(root.querySelector('.phase-title')!.textContent).toBe('Afternoon');
});

test('fallen screen copy for 0, 1, 3 deaths', () => {
  expect(cannonText(0)).toBe('No cannons sound today.');
  expect(cannonText(1)).toBe('One cannon shot sounds in the distance.');
  expect(cannonText(3)).toBe('3 cannon shots sound in the distance.');
});

test('fallen screen appears after the night', async () => {
  const { root } = await startGame();
  nextScreen(root); // afternoon
  nextScreen(root); // night
  nextScreen(root); // fallen
  expect(root.querySelector('.fallen h2')!.textContent).toContain('Fallen Tributes');
});

test('tributes panel greys only tributes dead by the current screen', async () => {
  const { root, ctx } = await startGame();
  click(root, 'button.open-roster');
  const s = ctx.session!;
  if (s.kind !== 'live') throw new Error();
  // Only deaths revealed so far (step 0 of the opening) are greyed.
  const revealedDead = 24 - aliveAt(s, currentScreen(s)).size;
  expect(root.querySelectorAll('.roster-item.dead').length).toBe(revealedDead);
  expect(root.querySelectorAll('.roster-item').length).toBe(24);
});

test('replay shows Replay badge and skip goes to victor', async () => {
  const { root, ctx } = await mount();
  const g = newGame(defaultSetup(), 21);
  while (!g.over) advance(g);
  ctx.setSession({ kind: 'replay', recording: makeRecording(g), cursor: 0 });
  ctx.show('session');
  expect(root.querySelector('.badge')!.textContent).toBe('Replay');
  click(root, 'button.skip');
  expect(root.querySelector('.victor')).not.toBeNull();
  expect(root.querySelector('.victor h2')!.textContent).toBe(g.tributes.find(t => t.id === g.victorId)!.name);
});

test('stats table lists every tribute once', async () => {
  const { root, ctx } = await startGame();
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind !== 'victor') {
    click(root, 'button.proceed');
    if (++guard > 500) throw new Error('no victor');
  }
  click(root, 'button.view-stats');
  expect(root.querySelectorAll('.placement')).toHaveLength(24);
  expect(root.querySelectorAll('.placement.first')).toHaveLength(1);
});

test('leaving a live game keeps it resumable', async () => {
  const { root, ctx } = await startGame();
  click(root, 'button.to-setup');
  expect(root.querySelector('.setup-screen')).not.toBeNull();
  expect(root.textContent).toContain('You have Games in progress.');
  expect(ctx.resumable).not.toBeNull();
});

test('starting new Games asks before replacing Games in progress', async () => {
  const { root, ctx } = await startGame();
  click(root, 'button.proceed');
  click(root, 'button.to-setup');
  const saved = ctx.resumable;
  const original = window.confirm;
  try {
    window.confirm = () => false;
    click(root, 'button.start');
    expect(root.querySelector('.setup-screen')).not.toBeNull();
    expect(ctx.resumable).toBe(saved);
    window.confirm = () => true;
    click(root, 'button.start');
    expect(root.querySelector('.phase-title')!.textContent).toBe('The Cornucopia');
  } finally {
    window.confirm = original;
  }
});

test('watching a recording asks before replacing Games in progress', async () => {
  const { root, ctx } = await startGame();
  click(root, 'button.to-setup');
  const saved = ctx.resumable;
  const g = newGame(defaultSetup(), 31);
  while (!g.over) advance(g);
  const original = window.confirm;
  try {
    window.confirm = () => false;
    await handleRecordingText(ctx, serializeRecording(makeRecording(g)));
    expect(ctx.resumable).toBe(saved);
    expect(root.querySelector('.setup-screen')).not.toBeNull();
  } finally {
    window.confirm = original;
  }
});

test('stats rows show days survived', async () => {
  const { root, ctx } = await mount();
  const g = newGame(defaultSetup(), 41);
  while (!g.over) advance(g);
  ctx.setSession({ kind: 'replay', recording: makeRecording(g), cursor: 0 });
  ctx.show('session');
  click(root, 'button.skip');
  click(root, 'button.view-stats');
  const rows = [...root.querySelectorAll('.placement')];
  const stats = makeRecording(g).stats;
  rows.forEach((row, i) => {
    const d = stats.placements[i]!.daysSurvived;
    expect(row.textContent).toContain(`Survived ${d} ${d === 1 ? 'day' : 'days'}`);
  });
});

test('shrinking then restoring the cast brings tributes back', async () => {
  const { root, ctx } = await mount();
  const last = [...root.querySelectorAll('.tribute-card input.name')].at(-1)!;
  change(last, 'Zed', 'input');
  ctx.setup.tributes[11]![1]!.image = { kind: 'url', url: 'https://example.com/z.png' };
  change(root.querySelector('select[name="districts"]')!, '1');
  change(root.querySelector('select[name="per"]')!, '1');
  expect(cards(root)).toHaveLength(1);
  change(root.querySelector('select[name="districts"]')!, '12');
  change(root.querySelector('select[name="per"]')!, '2');
  expect(ctx.setup.tributes[11]![1]).toMatchObject({ name: 'Zed', image: { kind: 'url', url: 'https://example.com/z.png' } });
});

// ---------- Minor fixes ----------

test('a pasted code without its prefix gets the code-specific message', async () => {
  const { root, ctx } = await mount();
  await handleImportText(ctx, 'lZJBT8MwDIbv');
  expect(root.querySelector('.import-error')!.textContent).toBe("That setup code isn't valid.");
});

test('recording errors are not shown in the Import a setup panel', async () => {
  const { root, ctx } = await mount();
  await handleRecordingText(ctx, JSON.stringify({ type: 'hgs-setup', formatVersion: 1, setup: defaultSetup() }));
  expect(root.querySelector('.import-panel')?.textContent ?? '').not.toContain("isn't a recording");
  expect(root.querySelector('.recording-error')!.textContent).toContain("This file isn't a recording.");
});

test('the final Fallen screen is not called Nightfall when the Games end in daylight', async () => {
  const { root, ctx } = await mount();
  let g = newGame(defaultSetup(), 1);
  for (let seed = 1; seed < 200; seed++) {
    g = newGame(defaultSetup(), seed);
    while (!g.over) advance(g);
    if (g.log.at(-1)!.time !== 'night') break;
  }
  expect(g.log.at(-1)!.time).not.toBe('night');
  ctx.setSession({ kind: 'replay', recording: makeRecording(g), cursor: 0 });
  ctx.show('session');
  click(root, 'button.skip');
  const s = ctx.session!;
  ctx.session = { ...s, cursor: s.cursor - 1 }; // the final Fallen screen sits just before the victor
  ctx.rerender();
  expect(root.querySelector('.fallen')).not.toBeNull();
  expect(root.querySelector('.phase-title')!.textContent).not.toBe('Nightfall');
});

test('copy code reports an error when compression is unavailable', async () => {
  const { root } = await mount();
  const original = globalThis.CompressionStream;
  // @ts-expect-error simulate an older browser
  delete globalThis.CompressionStream;
  try {
    [...root.querySelectorAll('.toolbar button')].find(b => b.textContent!.includes('Copy code'))!.dispatchEvent(new Event('click'));
    await new Promise(r => setTimeout(r, 20));
    expect(root.querySelector('.toast.error')?.textContent).toMatch(/couldn't make a setup code/i);
  } finally {
    globalThis.CompressionStream = original;
  }
});

test('placeholder avatars keep the same color from setup to the Games', async () => {
  const { root } = await mount();
  change(root.querySelectorAll('.tribute-card input.name')[3]!, 'Quinn Ash', 'input');
  const setupSrc = root.querySelectorAll('.tribute-card img')[3]!.getAttribute('src');
  click(root, 'button.start');
  click(root, 'button.open-roster');
  const roster = [...root.querySelectorAll('.roster-item')].find(r => r.textContent!.includes('Quinn Ash'))!;
  expect(roster.querySelector('img')!.getAttribute('src')).toBe(setupSrc);
});

test('the app is branded The Reaping', async () => {
  const { root } = await mount();
  expect(root.querySelector('.app-header h1')!.textContent).toBe('The Reaping');
});

test('a session saved by the previous version resumes', async () => {
  const fs = await import('node:fs');
  const { KEYS } = await import('../src/io/persist');
  const store = await openStore();
  await store.set(KEYS.session, JSON.parse(fs.readFileSync('tests/fixtures/v1-session.json', 'utf8')));
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  await mountApp(root, store);
  [...root.querySelectorAll('.banner button')].find(b => b.textContent === 'Resume')!.dispatchEvent(new Event('click'));
  expect(root.querySelector('.phase-title, .fallen')).not.toBeNull();
  nextScreen(root);
});
