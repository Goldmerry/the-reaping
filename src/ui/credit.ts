import { APP_VERSION } from '../io/setupFile';
import { h } from './dom';

export const SOURCE_URL = 'https://github.com/Goldmerry/the-reaping';
export const CREATOR_URL = 'https://github.com/Goldmerry';

const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

/** A small credit line: the app, its creator and where the source lives. Shipped in every build. */
export function creditLine(): HTMLElement {
  return h('p', { class: 'credit' },
    `The Reaping v${APP_VERSION} · Made by `, link(CREATOR_URL, 'Goldmerry'), ' · ', link(SOURCE_URL, 'Source on GitHub'));
}
