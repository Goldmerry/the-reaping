// @vitest-environment happy-dom
import { test, expect } from 'vitest';
import { portrait, placeholderAvatar } from '../src/ui/portrait';
import { mountApp } from '../src/ui/app';
import { handleImportText } from '../src/ui/setupScreen';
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
