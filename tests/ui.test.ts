// @vitest-environment happy-dom
import { test, expect } from 'vitest';
import { portrait, placeholderAvatar } from '../src/ui/portrait';
import { mountApp } from '../src/ui/app';
import { handleImportText, handleRecordingText } from '../src/ui/setupScreen';
import { openStore } from '../src/io/persist';
import { makeRecording, serializeRecording } from '../src/io/recording';
import { advance, newGame } from '../src/engine/game';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { createRng } from '../src/engine/rng';
import { getStats } from '../src/engine/stats';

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
  expect(root.querySelectorAll('.section').length).toBeGreaterThan(0);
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

// ---------- Sectioned phases & tap-to-reveal ----------
import type { PhaseRecord as PR, SectionRecord as SR } from '../src/engine/types';
import type { Recording as Rec } from '../src/io/recording';

const a7 = (text: string, step: 'solo' | 'approach' | 'clash' | 'aftermath', participants: string[], deaths: string[] = []) =>
  ({ templateId: 'x', text, participants, deaths, step });
const unit7 = (id: string, n: number): SR =>
  ({ kind: 'unit', sideA: [id], sideB: [], zone: 'forest', actions: [...Array(n)].map((_, i) => a7(`solo ${id} ${i}`, 'solo', [id])) });
const fight7: SR = {
  kind: 'encounter', sideA: ['t1'], sideB: ['t2'], zone: 'river',
  actions: [a7('N1 closes in on N2.', 'approach', ['t1', 't2']), a7('N1 kills N2.', 'clash', ['t1', 't2'], ['t2']), a7('N1 takes a knife.', 'aftermath', ['t1', 't2'])],
};
const phase7: PR = { day: 1, time: 'morning', mode: 'normal', hazard: null, title: '', intro: null, sections: [unit7('t0', 2), fight7, unit7('t3', 1)], deaths: ['t2'] };
async function mountHand() {
  const m = await mount();
  const cast = ['t0', 't1', 't2', 't3'].map((id, i) => ({ id, name: `N${i}`, gender: 'female' as const, district: i + 1, image: null }));
  const recording = { type: 'hgs-recording', formatVersion: 3, appVersion: 'x', createdAt: '', arena: 'wilds', cast,
    phases: [phase7, { ...phase7, time: 'afternoon', sections: [unit7('t0', 1)], deaths: [] }],
    stats: { victorId: 't0', days: 1, placements: [], alliances: [] } } as unknown as Rec;
  m.ctx.setSession({ kind: 'replay', recording, cursor: 0, step: 0 });
  m.ctx.show('session');
  return m;
}
const sections = (root: HTMLElement) => [...root.querySelectorAll('.section')];
const items = (el: Element) => el.querySelectorAll('.timeline li').length;
const remain = (root: HTMLElement) => Number(root.querySelector('.remaining strong')!.textContent);

test('a unit section reveals all its actions in one step', async () => {
  const { root } = await mountHand();
  expect(sections(root)).toHaveLength(1);
  expect(items(sections(root)[0]!)).toBe(2);
});

test('an encounter reveals one action per Continue', async () => {
  const { root } = await mountHand();
  click(root, 'button.proceed');
  expect(sections(root)).toHaveLength(2);
  expect(items(sections(root)[1]!)).toBe(1);
  click(root, 'button.proceed');
  expect(items(sections(root)[1]!)).toBe(2);
  click(root, 'button.proceed');
  expect(items(sections(root)[1]!)).toBe(3);
  click(root, 'button.proceed');
  expect(sections(root)).toHaveLength(3);
});

test('counter and Continue/Next labels', async () => {
  const { root } = await mountHand();
  expect(root.querySelector('.section-counter')!.textContent).toBe('Section 1 of 3');
  expect(root.querySelector('button.proceed')!.textContent).toContain('Continue');
  for (let i = 0; i < 4; i++) click(root, 'button.proceed');
  expect(root.querySelector('.section-counter')!.textContent).toBe('Section 3 of 3');
  expect(root.querySelector('button.proceed')!.textContent).toContain('Next');
});

test('Skip reveals the whole phase', async () => {
  const { root } = await mountHand();
  click(root, 'button.skip-phase');
  expect(sections(root)).toHaveLength(3);
  expect(items(sections(root)[1]!)).toBe(3);
  expect(root.querySelector('button.skip-phase')).toBeNull();
});

test('remain counter only drops when the death is revealed', async () => {
  const { root } = await mountHand();
  click(root, 'button.proceed'); // approach
  expect(remain(root)).toBe(4);
  click(root, 'button.proceed'); // clash (N2 dies)
  expect(remain(root)).toBe(3);
});

test('tributes panel only greys revealed deaths', async () => {
  const { root } = await mountHand();
  click(root, 'button.proceed'); // approach
  click(root, 'button.open-roster');
  expect(root.querySelectorAll('.roster-item.dead')).toHaveLength(0);
  click(root, 'button.close-roster');
  click(root, 'button.proceed'); // clash
  click(root, 'button.open-roster');
  expect(root.querySelectorAll('.roster-item.dead')).toHaveLength(1);
});

test('encounter header shows both sides and VS', async () => {
  const { root } = await mountHand();
  click(root, 'button.proceed');
  const enc = root.querySelector('.section.encounter')!;
  expect(enc.querySelector('.vs')!.textContent).toBe('VS');
  expect(enc.querySelector('.section-names')!.textContent).toBe('N1 vs N2');
  expect(sections(root)[0]!.querySelector('.section-tag')!.textContent).toBe('the forest');
});

// ---------- Autoplay ----------
import { vi } from 'vitest';
import { STEP_MS } from '../src/ui/autoplay';

function withFakeTimers<T>(fn: () => Promise<T> | T) {
  return async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try { await fn(); } finally { vi.useRealTimers(); }
  };
}
const stepNow = (ctx: { session: Session | null }) => ctx.session?.step ?? 0;

test('autoplay advances one step per interval', withFakeTimers(async () => {
  const { root, ctx } = await mountHand();
  click(root, 'button.autoplay-toggle');
  expect(root.querySelector('button.autoplay-toggle')!.getAttribute('aria-pressed')).toBe('true');
  vi.advanceTimersByTime(STEP_MS.normal - 100);
  expect(stepNow(ctx)).toBe(0);
  vi.advanceTimersByTime(100);
  expect(stepNow(ctx)).toBe(1);
  vi.advanceTimersByTime(STEP_MS.normal);
  expect(stepNow(ctx)).toBe(2);
  click(root, 'button.autoplay-toggle'); // off
}));

test('autoplay moves through a Fallen screen and stops at the Victor screen', withFakeTimers(async () => {
  const { root, ctx } = await mount();
  const g = newGame(resizeSetup(defaultSetup(), 3, 1), 4);
  while (!g.over) advance(g);
  ctx.setSession({ kind: 'replay', recording: makeRecording(g), cursor: 0, step: 0 });
  ctx.show('session');
  click(root, 'button.autoplay-toggle');
  click(root, 'button.speed-fast');
  let sawFallen = false;
  for (let i = 0; i < 400 && currentScreen(ctx.session!).kind !== 'victor'; i++) {
    vi.advanceTimersByTime(STEP_MS.fast * 2);
    if (currentScreen(ctx.session!).kind === 'fallen') sawFallen = true;
  }
  expect(sawFallen).toBe(true);
  expect(currentScreen(ctx.session!).kind).toBe('victor');
  vi.advanceTimersByTime(60_000);
  expect(currentScreen(ctx.session!).kind).toBe('victor');
  ctx.prefs.autoplay = false; // the Victor screen has no autoplay controls
}));

test('autoplay pauses while the roster is open', withFakeTimers(async () => {
  const { root, ctx } = await mountHand();
  click(root, 'button.autoplay-toggle');
  click(root, 'button.open-roster');
  vi.advanceTimersByTime(STEP_MS.normal * 5);
  expect(stepNow(ctx)).toBe(0);
  click(root, 'button.close-roster');
  vi.advanceTimersByTime(STEP_MS.normal);
  expect(stepNow(ctx)).toBe(1);
  click(root, 'button.autoplay-toggle'); // off
}));

test('leaving the session stops autoplay', withFakeTimers(async () => {
  const { root, ctx } = await mountHand();
  click(root, 'button.autoplay-toggle');
  click(root, 'button.to-setup');
  const kept = ctx.resumable;
  vi.advanceTimersByTime(STEP_MS.normal * 5);
  expect(ctx.resumable).toBe(kept);
  expect(kept?.step ?? 0).toBe(0);
  expect(root.querySelector('.setup-screen')).not.toBeNull();
  ctx.prefs.autoplay = false;
}));

test('tapping Continue during autoplay advances once and reschedules', withFakeTimers(async () => {
  const { root, ctx } = await mountHand();
  click(root, 'button.autoplay-toggle');
  vi.advanceTimersByTime(1000);
  click(root, 'button.proceed');
  expect(stepNow(ctx)).toBe(1);
  vi.advanceTimersByTime(STEP_MS.normal - 100);
  expect(stepNow(ctx)).toBe(1);
  vi.advanceTimersByTime(100);
  expect(stepNow(ctx)).toBe(2);
  click(root, 'button.autoplay-toggle'); // off
}));

test('autoplay preference persists', async () => {
  const store = await openStore();
  const mountWith = async () => {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    const ctx = await mountApp(root, store);
    return { root, ctx };
  };
  const first = await mountWith();
  first.ctx.prefs = { ...first.ctx.prefs, autoplay: true, speed: 'slow' };
  first.ctx.savePrefs();
  await new Promise(r => setTimeout(r, 10));
  const second = await mountWith();
  expect(second.ctx.prefs).toMatchObject({ autoplay: true, speed: 'slow' });
  second.ctx.prefs.autoplay = false;
  second.ctx.savePrefs();
});

// ---------- Animation replay (final review) ----------
test('closing the Tributes panel does not replay reveal animations', async () => {
  const { root } = await mountHand();
  click(root, 'button.proceed'); // approach
  click(root, 'button.proceed'); // clash: death
  expect(root.querySelector('.section.flash')).not.toBeNull();
  expect(root.querySelector('.portrait.dying')).not.toBeNull();
  click(root, 'button.open-roster');
  click(root, 'button.close-roster');
  expect(root.querySelector('.section.flash')).toBeNull();
  expect(root.querySelector('.just-revealed')).toBeNull();
  expect(root.querySelector('.portrait.dying')).toBeNull();
});

// ---- Arena names on screens ----
test("replay uses the recording's arena for zone tags", async () => {
  const { renderPhaseBody } = await import('../src/ui/gameScreen');
  const cast = new Map([['t0', { id: 't0', name: 'Ava', gender: 'female' as const, district: 1, image: null }]]);
  const rec: PR = {
    day: 2, time: 'morning', mode: 'normal', hazard: null, title: 'Day 2 · Morning', intro: null, deaths: [],
    sections: [{ kind: 'unit', sideA: ['t0'], sideB: [], zone: 'river', actions: [{ templateId: 'flavor.x', text: 'Ava waits.', participants: ['t0'], deaths: [], step: 'solo' }] }],
  };
  expect(renderPhaseBody(rec, cast, 9, new Set(), 'frozen', false).textContent).toContain('the frozen lake');
  expect(renderPhaseBody(rec, cast, 9, new Set(), 'wilds', false).textContent).toContain('the river');
});

test('stats and victor screens name the arena', async () => {
  const { root, ctx } = await startGame();
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind !== 'victor') {
    click(root, 'button.proceed');
    if (++guard > 500) throw new Error('no victor');
  }
  expect(root.textContent).toContain('Arena: The Wilds');
  click(root, 'button.view-stats');
  expect(root.textContent).toContain('Arena: The Wilds');
});

// ---- Arena panel (Simple/Advanced) ----
function pick(root: HTMLElement, name: string, value: string) {
  const input = root.querySelector(`input[name="${name}"][value="${value}"]`) as HTMLInputElement | null;
  if (!input) throw new Error(`no ${name}=${value}`);
  input.checked = input.type === 'checkbox' ? !input.checked : true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
const checkedValue = (root: HTMLElement, name: string) =>
  (root.querySelector(`input[name="${name}"]:checked`) as HTMLInputElement | null)?.value ?? null;
const hazardLabels = (root: HTMLElement) =>
  [...root.querySelectorAll('input[name="hazard"]')].map(i => i.closest('label')!.textContent!.trim());

test('simple hides advanced controls', async () => {
  const { root } = await mount();
  expect(root.querySelector('.arena-panel')).not.toBeNull();
  expect(checkedValue(root, 'arena-mode')).toBe('simple');
  expect(checkedValue(root, 'arena')).toBe('wilds');
  expect(checkedValue(root, 'pace')).toBe('standard');
  expect(root.querySelector('.arena-advanced')).toBeNull();
  pick(root, 'arena-mode', 'advanced');
  expect(root.querySelector('.arena-advanced')).not.toBeNull();
  pick(root, 'arena-mode', 'simple');
});

test('advanced shows hazards for the chosen arena', async () => {
  const { root } = await mount();
  pick(root, 'arena-mode', 'advanced');
  pick(root, 'arena', 'frozen');
  expect(hazardLabels(root)).toEqual(['Blizzard', 'Avalanche', 'Deep Freeze', 'White Wolves', 'Whiteout']);
  expect(root.querySelector('.arena-blurb')!.textContent).toContain('cold');
  pick(root, 'arena', 'wilds');
  pick(root, 'arena-mode', 'simple');
});

test('random hides hazard checkboxes', async () => {
  const { root } = await mount();
  pick(root, 'arena-mode', 'advanced');
  pick(root, 'arena', 'random');
  expect(root.querySelectorAll('input[name="hazard"]')).toHaveLength(0);
  expect(root.querySelector('.hazards-random-note')).not.toBeNull();
  pick(root, 'arena', 'wilds');
  pick(root, 'arena-mode', 'simple');
});

test('pace shows custom after a deadliness change, and choosing a pace resets it', async () => {
  const { root, ctx } = await mount();
  pick(root, 'arena-mode', 'advanced');
  pick(root, 'deadliness', 'brutal');
  expect(root.querySelector('.pace-custom')).not.toBeNull();
  expect(checkedValue(root, 'pace')).toBeNull();
  pick(root, 'pace', 'quick');
  expect(root.querySelector('.pace-custom')).toBeNull();
  expect(checkedValue(root, 'deadliness')).toBe('brutal');
  expect(checkedValue(root, 'hazardFrequency')).toBe('often');
  expect(ctx.setup.settings.pace).toBe('quick');
  pick(root, 'pace', 'standard');
  pick(root, 'arena-mode', 'simple');
});

test('unchecking a hazard stores it per arena', async () => {
  const { root, ctx } = await mount();
  pick(root, 'arena-mode', 'advanced');
  pick(root, 'arena', 'frozen');
  pick(root, 'hazard', 'blizzard');
  expect(ctx.setup.settings.advanced.disabledHazards.frozen).toEqual(['blizzard']);
  expect((root.querySelector('input[name="hazard"][value="blizzard"]') as HTMLInputElement).checked).toBe(false);
  pick(root, 'arena', 'city');
  expect([...root.querySelectorAll('input[name="hazard"]')].every(i => (i as HTMLInputElement).checked)).toBe(true);
  pick(root, 'arena', 'frozen');
  pick(root, 'hazard', 'blizzard');
  expect(ctx.setup.settings.advanced.disabledHazards.frozen).toEqual([]);
  pick(root, 'feast', 'on');
  expect(ctx.setup.settings.advanced.feast).toBe(false);
  pick(root, 'feast', 'on');
  pick(root, 'arena', 'wilds');
  pick(root, 'arena-mode', 'simple');
});

test('arena settings persist through the setup save', async () => {
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  const store = await openStore();
  const mountWith = async () => {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    return { root, ctx: await mountApp(root, store) };
  };
  const first = await mountWith();
  pick(first.root, 'arena', 'volcanic');
  await wait(400);
  const second = await mountWith();
  expect(second.ctx.setup.settings.arena).toBe('volcanic');
  expect(checkedValue(second.root, 'arena')).toBe('volcanic');
  pick(second.root, 'arena', 'wilds');
  await wait(400);
});

// ---- Credit ----
test('setup and stats screens credit the creator and link to the source', async () => {
  const { APP_VERSION } = await import('../src/io/setupFile');
  const check = (root: HTMLElement) => {
    const credit = root.querySelector('.credit');
    expect(credit, 'credit line').not.toBeNull();
    expect(credit!.textContent).toContain(`The Reaping v${APP_VERSION}`);
    expect(credit!.textContent).toContain('Made by Goldmerry');
    const links = [...credit!.querySelectorAll('a')].map(a => a.getAttribute('href'));
    expect(links).toContain('https://github.com/Goldmerry/the-reaping');
    expect(links).toContain('https://github.com/Goldmerry');
    for (const a of credit!.querySelectorAll('a')) expect(a.getAttribute('rel')).toContain('noopener');
  };
  const { root, ctx } = await startGame();
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind !== 'victor') {
    click(root, 'button.proceed');
    if (++guard > 500) throw new Error('no victor');
  }
  click(root, 'button.view-stats');
  check(root);
  check((await mount()).root);
});

// ---- Sponsors: switch and Choose your Sponsors ----
async function mountShared() {
  const store = await openStore();
  const mountWith = async () => {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    return { root, ctx: await mountApp(root, store) };
  };
  return { store, mountWith };
}
function setSponsorsSwitch(root: HTMLElement, on: boolean) {
  const box = root.querySelector('input[name="sponsors-toggle"]') as HTMLInputElement;
  box.checked = on;
  box.dispatchEvent(new Event('change', { bubbles: true }));
}
function typeSponsor(root: HTMLElement, i: number, name: string) {
  const input = root.querySelectorAll('input.sponsor-name')[i] as HTMLInputElement;
  input.value = name;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const pickTribute = (root: HTMLElement, id: string) => (root.querySelector(`button.pick-tribute[data-id="${id}"]`) as HTMLButtonElement).click();
const beginSponsored = (root: HTMLElement) => root.querySelector('button.begin-sponsored') as HTMLButtonElement;
function toVictor(root: HTMLElement, ctx: { session: unknown }) {
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind !== 'victor') {
    click(root, 'button.proceed');
    if (++guard > 600) throw new Error('no victor');
  }
}
async function sponsorsOn() {
  const m = await mount();
  setSponsorsSwitch(m.root, true);
  return m;
}
function sponsorsOff(ctx: { prefs: { sponsors: boolean; sponsorNames: string[] }; savePrefs(): void }) {
  ctx.prefs.sponsors = false;
  ctx.prefs.sponsorNames = [];
  ctx.savePrefs();
}

test('sponsors switch is off by default and Begin goes straight to the Games', async () => {
  const { root } = await mount();
  expect((root.querySelector('input[name="sponsors-toggle"]') as HTMLInputElement).checked).toBe(false);
  click(root, 'button.start');
  expect(root.querySelector('.sponsors-screen')).toBeNull();
  expect(root.querySelector('.phase-title')).not.toBeNull();
});

test('with sponsors on, Begin opens Choose your Sponsors showing the names the Games will use', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  expect(root.querySelector('.sponsors-screen')).not.toBeNull();
  const shown = [...root.querySelectorAll('button.pick-tribute')].map(b => b.querySelector('.name')!.textContent);
  expect(shown).toHaveLength(24);
  expect(shown.every(n => n && n.length > 0)).toBe(true);
  typeSponsor(root, 0, 'Sam');
  const id = (root.querySelector('button.pick-tribute') as HTMLElement).dataset.id!;
  pickTribute(root, id);
  beginSponsored(root).click();
  const s = ctx.session as Session;
  if (s.kind !== 'live') throw new Error('live');
  expect(s.game.tributes.map(t => t.name)).toEqual(shown);
  expect(s.sponsors).toEqual([{ name: 'Sam', tributeId: id }]);
  sponsorsOff(ctx);
});

test('Begin is disabled until a named sponsor has a pick', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  expect(beginSponsored(root).disabled).toBe(true);
  typeSponsor(root, 0, 'Sam');
  expect(beginSponsored(root).disabled).toBe(true);
  pickTribute(root, 't3');
  expect(beginSponsored(root).disabled).toBe(false);
  sponsorsOff(ctx);
});

test('duplicate names ignoring case block Begin and show why', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  typeSponsor(root, 0, 'Sam');
  pickTribute(root, 't1');
  click(root, 'button.add-sponsor');
  typeSponsor(root, 1, 'sam');
  pickTribute(root, 't2');
  expect(beginSponsored(root).disabled).toBe(true);
  expect(root.querySelectorAll('.sponsor-row')[1]!.querySelector('.row-problem')!.textContent).toMatch(/already/i);
  sponsorsOff(ctx);
});

test('a named row without a pick sits out', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  typeSponsor(root, 0, 'Sam');
  pickTribute(root, 't1');
  click(root, 'button.add-sponsor');
  typeSponsor(root, 1, 'Jo');
  expect(root.querySelectorAll('.sponsor-row')[1]!.textContent).toMatch(/sitting out/i);
  beginSponsored(root).click();
  const s = ctx.session as Session;
  expect(s.kind === 'live' && s.sponsors).toEqual([{ name: 'Sam', tributeId: 't1' }]);
  sponsorsOff(ctx);
});

test('Skip starts without sponsors', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  click(root, 'button.skip-sponsors');
  const s = ctx.session as Session;
  expect(s.kind === 'live' && (s.sponsors ?? [])).toEqual([]);
  expect(root.querySelector('.phase-title')).not.toBeNull();
  sponsorsOff(ctx);
});

test('remembered names come back as rows with no picks, and Play again then Back returns to the Victor screen', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  typeSponsor(root, 0, 'Sam');
  pickTribute(root, 't1');
  click(root, 'button.add-sponsor');
  typeSponsor(root, 1, 'Jo');
  pickTribute(root, 't2');
  beginSponsored(root).click();
  toVictor(root, ctx);
  const finished = ctx.session as Session;
  click(root, 'button.play-again');
  expect(root.querySelector('.sponsors-screen')).not.toBeNull();
  expect([...root.querySelectorAll('input.sponsor-name')].map(i => (i as HTMLInputElement).value)).toEqual(['Sam', 'Jo']);
  expect(root.querySelectorAll('.sponsor-row .pick-summary.picked')).toHaveLength(0);
  click(root, 'button.back-from-sponsors');
  expect(root.querySelector('.sponsors-screen')).toBeNull();
  expect(ctx.session).toBe(finished);
  expect(currentScreen(ctx.session as Session).kind).toBe('victor');
  sponsorsOff(ctx);
});

test('Back from a fresh Choose your Sponsors returns to setup', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  click(root, 'button.back-from-sponsors');
  expect(root.querySelector('.setup-screen')).not.toBeNull();
  expect(ctx.session).toBeNull();
  sponsorsOff(ctx);
});

test('a reload while picking shows setup and keeps saved Games resumable', async () => {
  const { mountWith } = await mountShared();
  const first = await mountWith();
  click(first.root, 'button.start');
  first.ctx.prefs.sponsors = true;
  first.ctx.savePrefs();
  first.ctx.show('setup');
  click(first.root, 'button.start');
  expect(first.root.querySelector('.sponsors-screen')).not.toBeNull();
  await new Promise(r => setTimeout(r, 50));
  const second = await mountWith();
  expect(second.root.querySelector('.setup-screen')).not.toBeNull();
  expect(second.ctx.resumable).not.toBeNull();
  sponsorsOff(second.ctx);
  second.ctx.setSession(null);
});

test('the sponsors switch persists across a remount', async () => {
  const { mountWith } = await mountShared();
  const first = await mountWith();
  setSponsorsSwitch(first.root, true);
  await new Promise(r => setTimeout(r, 20));
  const second = await mountWith();
  expect((second.root.querySelector('input[name="sponsors-toggle"]') as HTMLInputElement).checked).toBe(true);
  sponsorsOff(second.ctx);
});

// ---- Sponsors: shown during the Games ----
async function mountSponsored(seed: number, choose: (game: import('../src/engine/types').GameState) => { name: string; tributeId: string }[]) {
  const { prepareGame, beginLive } = await import('../src/session/session');
  const m = await mount();
  const p = prepareGame(randomizeSetup(resizeSetup(defaultSetup(), 12, 2), createRng(seed)), seed);
  // Pick from a copy of the game that has played its opening, so tests can aim at specific fates.
  const preview = structuredClone(p.game);
  advance(preview);
  m.ctx.setSession(beginLive(p, choose(preview)));
  m.ctx.show('session');
  return m;
}
const chips = (root: HTMLElement) => [...root.querySelectorAll('.sponsor-chip')] as HTMLElement[];

test('strip follows revealed deaths step by step', async () => {
  let target = '';
  const { root, ctx } = await mountSponsored(11, g => {
    const opening = g.log[0]!;
    // A death that is not in the first section, so the chip must start alive and flip later.
    const later = opening.sections.slice(1).flatMap(s => s.actions.flatMap(a => a.deaths))[0]!;
    target = later;
    const survivor = g.tributes.find(t => t.alive)!.id;
    return [{ name: 'Sam', tributeId: later }, { name: 'Priya', tributeId: survivor }];
  });
  expect(target).not.toBe('');
  let sawAlive = false;
  let sawOut = false;
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind === 'phase' || currentScreen(ctx.session as Session).kind === 'fallen') {
    const s = ctx.session as Session;
    const alive = aliveAt(s, currentScreen(s));
    const strip = chips(root);
    expect(strip).toHaveLength(2);
    const sam = strip[0]!;
    expect(sam.classList.contains('out')).toBe(!alive.has(target));
    expect(strip[1]!.classList.contains('out')).toBe(!alive.has((s as Session & { sponsors: { tributeId: string }[] }).sponsors[1]!.tributeId));
    if (sam.classList.contains('out')) sawOut = true; else sawAlive = true;
    if (sawOut && sawAlive && guard > 40) break;
    click(root, 'button.proceed');
    if (++guard > 600) break;
  }
  expect(sawAlive).toBe(true);
  expect(sawOut).toBe(true);
});

test('section headers tag picked tributes, and shared picks list both sponsors', async () => {
  let id = '';
  const { root } = await mountSponsored(5, g => {
    id = g.log[0]!.sections[0]!.sideA[0]!;
    return [{ name: 'Priya', tributeId: id }, { name: 'Jo', tributeId: id }];
  });
  click(root, 'button.skip-phase');
  const tags = [...root.querySelectorAll('.section-head .sponsor-tag')].map(t => t.textContent);
  expect(tags).toContain('Priya, Jo');
});

test('Fallen cards say whose pick fell', async () => {
  let id = '';
  const { root, ctx } = await mountSponsored(11, g => {
    id = g.log[0]!.deaths[0]!;
    return [{ name: 'Priya', tributeId: id }, { name: 'Jo', tributeId: id }];
  });
  let guard = 0;
  while (currentScreen(ctx.session as Session).kind !== 'fallen') { click(root, 'button.proceed'); if (++guard > 300) throw new Error('no fallen'); }
  const notes = [...root.querySelectorAll('.fallen-card .sponsor-note')].map(n => n.textContent);
  expect(notes).toContain("Priya and Jo's pick");
});

test('Tributes panel shows sponsor tags', async () => {
  let id = '';
  const { root } = await mountSponsored(5, g => {
    id = g.tributes[0]!.id;
    return [{ name: 'Sam', tributeId: id }];
  });
  click(root, 'button.open-roster');
  expect([...root.querySelectorAll('.roster-item .sponsor-tag')].map(t => t.textContent)).toEqual(['Sam']);
});

test('replays and unsponsored Games show no strip or tags, even with the switch on', async () => {
  const { root, ctx } = await mount();
  ctx.prefs.sponsors = true;
  click(root, 'button.start');
  click(root, 'button.skip-sponsors');
  expect(root.querySelector('.sponsor-strip')).toBeNull();
  expect(root.querySelector('.sponsor-tag')).toBeNull();
  const g = newGame(defaultSetup(), 2);
  while (!g.over) advance(g);
  ctx.setSession({ kind: 'replay', recording: makeRecording(g), cursor: 0, step: 0 });
  ctx.show('session');
  expect(root.querySelector('.sponsor-strip')).toBeNull();
  ctx.prefs.sponsors = false;
  ctx.setSession(null);
});

// ---- Sponsors: the reveal ----
async function sponsoredToVictor(seed: number, choose: (final: import('../src/engine/types').GameState) => { name: string; tributeId: string }[]) {
  const { prepareGame } = await import('../src/session/session');
  // Play a copy to the end so tests can pick the victor or a specific placing.
  const probe = prepareGame(randomizeSetup(resizeSetup(defaultSetup(), 12, 2), createRng(seed)), seed).game;
  while (!probe.over) advance(probe);
  const m = await mountSponsored(seed, () => choose(probe));
  toVictor(m.root, m.ctx);
  return { ...m, probe };
}

test('victor button reads The Sponsors and leads to the reveal, then Stats', async () => {
  const { root, ctx } = await sponsoredToVictor(9, g => [{ name: 'Priya', tributeId: g.victorId! }]);
  const btn = root.querySelector('button.view-stats') as HTMLButtonElement;
  expect(btn.textContent).toContain('The Sponsors');
  btn.click();
  expect(currentScreen(ctx.session as Session).kind).toBe('sponsors');
  expect(root.querySelector('.phase-title')!.textContent).toBe('The Sponsors');
  expect(root.querySelector('.sponsors-reveal')).not.toBeNull();
  click(root, 'button.proceed');
  expect(currentScreen(ctx.session as Session).kind).toBe('stats');
});

test('reveal lists winners first, groups shared picks, and orders the rest by place', async () => {
  const { root, probe } = await sponsoredToVictor(9, g => {
    const order = getStats(g).placements;
    return [
      { name: 'Sam', tributeId: order[5]!.id }, { name: 'Priya', tributeId: g.victorId! },
      { name: 'Jo', tributeId: order[2]!.id }, { name: 'Ana', tributeId: order[2]!.id },
    ];
  });
  click(root, 'button.view-stats');
  const lines = [...root.querySelectorAll('.sponsors-reveal .reveal-line')];
  expect(lines).toHaveLength(3);
  expect(lines[0]!.classList.contains('won')).toBe(true);
  expect(lines[0]!.textContent).toContain(`Priya picked ${probe.tributes.find(t => t.id === probe.victorId)!.name}, the victor!`);
  expect(lines[1]!.textContent).toMatch(/^.*Jo and Ana picked/);
  expect(lines[2]!.textContent).toMatch(/Sam picked .*: 6th/);
  expect(root.querySelector('.sponsors-reveal .nobody')).toBeNull();
});

test('nobody picked the victor shows Nobody saw that coming', async () => {
  const { root } = await sponsoredToVictor(9, g => [{ name: 'Sam', tributeId: getStats(g).placements[1]!.id }]);
  click(root, 'button.view-stats');
  expect(root.querySelector('.sponsors-reveal .nobody')!.textContent).toBe('Nobody saw that coming.');
  expect(root.querySelector('.reveal-line.won')).toBeNull();
});

test('without sponsors the victor button reads View stats and goes to Stats', async () => {
  const { root, ctx } = await startGame();
  toVictor(root, ctx);
  const btn = root.querySelector('button.view-stats') as HTMLButtonElement;
  expect(btn.textContent).toContain('View stats');
  btn.click();
  expect(currentScreen(ctx.session as Session).kind).toBe('stats');
});

// ---- Sponsors: review fixes ----
test('chips keep their state visible: tribute name in its own truncating span, state labelled', async () => {
  const { root } = await mountSponsored(5, g => [{ name: 'Sam', tributeId: g.tributes[0]!.id }]);
  const chip = chips(root)[0]!;
  expect(chip.querySelector('.chip-name')).not.toBeNull();
  expect(chip.lastElementChild!.classList.contains('chip-state')).toBe(true);
  expect(chip.getAttribute('aria-label')).toMatch(/Sam backs .+, (still in the Games|out of the Games)/);
});

test('picking a tribute keeps keyboard focus on it and marks it pressed', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  typeSponsor(root, 0, 'Sam');
  pickTribute(root, 't4');
  const btn = root.querySelector('button.pick-tribute[data-id="t4"]') as HTMLButtonElement;
  expect(document.activeElement).toBe(btn);
  expect(btn.getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('button.pick-tribute[data-id="t5"]')!.getAttribute('aria-pressed')).toBe('false');
  sponsorsOff(ctx);
});

test('focusing a name selects that row and updates the grid and heading', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  typeSponsor(root, 0, 'Sam');
  pickTribute(root, 't1');
  click(root, 'button.add-sponsor');
  typeSponsor(root, 1, 'Jo');
  pickTribute(root, 't2');
  (root.querySelectorAll('input.sponsor-name')[0] as HTMLInputElement).focus();
  expect(root.querySelector('.pick-heading')!.textContent).toBe('Sam sponsors…');
  expect(root.querySelector('button.pick-tribute[data-id="t1"]')!.getAttribute('aria-pressed')).toBe('true');
  expect(document.activeElement).toBe(root.querySelectorAll('input.sponsor-name')[0]);
  typeSponsor(root, 0, 'Samantha');
  expect(root.querySelector('.pick-heading')!.textContent).toBe('Samantha sponsors…');
  sponsorsOff(ctx);
});

test('removing a row above the selected one keeps the selection on the same person', async () => {
  const { root, ctx } = await sponsorsOn();
  click(root, 'button.start');
  for (const [i, n] of ['A', 'B', 'C'].entries()) {
    if (i > 0) click(root, 'button.add-sponsor');
    typeSponsor(root, i, n);
  }
  (root.querySelectorAll('.sponsor-row')[2] as HTMLElement).click();
  (root.querySelectorAll('button.remove-sponsor')[0] as HTMLButtonElement).click();
  expect(root.querySelector('.pick-heading')!.textContent).toBe('C sponsors…');
  pickTribute(root, 't6');
  const s = ctx.pending!;
  expect(s.rows.find(r => r.name === 'C')!.tributeId).toBe('t6');
  expect(s.rows.find(r => r.name === 'B')!.tributeId).toBeNull();
  sponsorsOff(ctx);
});

test('sponsors strip is a labelled group and row problems are announced politely from one place', async () => {
  const { root } = await mountSponsored(5, g => [{ name: 'Sam', tributeId: g.tributes[0]!.id }]);
  const strip = root.querySelector('.sponsor-strip')!;
  expect(strip.getAttribute('role')).toBe('group');
  expect(strip.getAttribute('aria-label')).toBe('Sponsors');
  const m = await sponsorsOn();
  click(m.root, 'button.start');
  expect(m.root.querySelectorAll('.row-problem[role="alert"]')).toHaveLength(0);
  expect(m.root.querySelector('.sponsors-bar .problems')!.getAttribute('aria-live')).toBe('polite');
  sponsorsOff(m.ctx);
});
