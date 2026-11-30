import type { ImageRef } from '../engine/types';
import { h } from './dom';

const COLORS = ['#7a4b2a', '#2f5d50', '#4a3f6b', '#6b2f3a', '#2f4d6b', '#5d5a2f', '#3f6b3f', '#6b4a2f', '#2f6b66', '#5a2f6b'];

function hash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? [words[0]![0]] : [words[0]![0], words[words.length - 1]![0]];
  return letters.join('').toUpperCase();
}

const escapeXml = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** An SVG data URL with initials on a color derived from `colorKey`. */
export function placeholderAvatar(name: string, colorKey: string): string {
  const bg = COLORS[hash(colorKey) % COLORS.length];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/>` +
    `<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Georgia,serif" font-size="40" fill="#f1e9da">${escapeXml(initials(name))}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function imageSrc(image: ImageRef | null): string | null {
  if (!image) return null;
  return image.kind === 'data' ? image.dataUrl : image.url;
}

export function portrait(
  image: ImageRef | null, name: string, colorKey: string,
  opts: { dead?: boolean; size?: 'sm' | 'md' | 'lg' } = {},
): HTMLElement {
  const fallback = placeholderAvatar(name, colorKey);
  const img = h('img', { src: imageSrc(image) ?? fallback, alt: name || 'Tribute portrait', loading: 'lazy', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => {
    if (img.getAttribute('src') !== fallback) img.setAttribute('src', fallback);
  });
  return h('div', { class: `portrait ${opts.size ?? 'md'}${opts.dead ? ' dead' : ''}` }, img);
}
