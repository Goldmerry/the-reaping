import type { GameState, Setup } from '../engine/types';
import type { SponsorRow } from '../session/sponsors';
import { defaultSetup } from '../engine/setup';
import { KEYS, type Store } from '../io/persist';
import type { Session } from '../session/session';
import { upgradeSession, upgradeSetup } from '../io/legacy';
import { coercePrefs, type Prefs } from './autoplay';
import { h } from './dom';
import { renderSetupScreen } from './setupScreen';
import { renderSponsorsScreen } from './sponsorsScreen';

export type View = 'setup' | 'session' | 'sponsors';

/** Choose your Sponsors in progress: a built but unplayed Games. Memory only, never saved. */
export interface PendingSponsors {
  setup: Setup;
  game: GameState;
  rows: SponsorRow[];
  /** The row a tapped tribute is assigned to. */
  selected: number;
  /** The finished session to go back to (Play again), or null when coming from setup. */
  returnTo: Session | null;
}

export interface AppCtx {
  store: Store;
  /** Show the "autosave is off" notice (dismissible, once per load). */
  storageNotice: boolean;
  session: Session | null;
  setup: Setup;
  view: View;
  /** A saved session found at startup, offered for resuming. */
  resumable: Session | null;
  importError: string | null;
  pending: PendingSponsors | null;
  /** Per-device viewing preferences (autoplay). */
  prefs: Prefs;
  savePrefs(): void;
  show(view: View): void;
  rerender(): void;
  setSession(s: Session | null): void;
  saveSetup(): void;
  saveSession(): void;
  toast(message: string, kind?: 'info' | 'error'): void;
}

/** Session screens are registered by the session UI module (keeps this file free of a cycle). */
let sessionRenderer: ((ctx: AppCtx) => HTMLElement) | null = null;
export function registerSessionRenderer(fn: (ctx: AppCtx) => HTMLElement): void {
  sessionRenderer = fn;
}

function isSetup(v: unknown): v is Setup {
  return typeof v === 'object' && v !== null && Array.isArray((v as Setup).tributes);
}

export async function mountApp(root: HTMLElement, store: Store): Promise<AppCtx> {
  const savedSetup = upgradeSetup(await store.get<unknown>(KEYS.setup));
  const savedSession = await store.get<unknown>(KEYS.session);
  const savedPrefs = await store.get<unknown>(KEYS.prefs);
  let setupTimer: ReturnType<typeof setTimeout> | null = null;
  let warnedSaveFail = false;
  const toastHost = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });

  const warnSave = (ok: boolean) => {
    if (!ok && !warnedSaveFail) {
      warnedSaveFail = true;
      ctx.toast("Couldn't save to this browser's storage. Export your setup to keep it.", 'error');
    }
  };

  const ctx: AppCtx = {
    store,
    storageNotice: !store.available,
    session: null,
    setup: isSetup(savedSetup) ? savedSetup : defaultSetup(),
    view: 'setup',
    resumable: upgradeSession(savedSession),
    importError: null,
    pending: null,
    prefs: coercePrefs(savedPrefs),
    savePrefs() {
      void store.set(KEYS.prefs, ctx.prefs);
    },
    show(view) {
      ctx.view = view;
      ctx.rerender();
      window.scrollTo?.(0, 0);
    },
    rerender() {
      const screen = ctx.view === 'session' && ctx.session && sessionRenderer ? sessionRenderer(ctx)
        : ctx.view === 'sponsors' && ctx.pending ? renderSponsorsScreen(ctx)
        : renderSetupScreen(ctx);
      root.replaceChildren(screen, toastHost);
    },
    setSession(s) {
      ctx.session = s;
      ctx.resumable = null;
      if (s) ctx.saveSession();
      else void store.del(KEYS.session);
    },
    saveSetup() {
      if (setupTimer) clearTimeout(setupTimer);
      setupTimer = setTimeout(() => { void store.set(KEYS.setup, ctx.setup).then(warnSave); }, 300);
    },
    saveSession() {
      if (ctx.session) void store.set(KEYS.session, ctx.session).then(warnSave);
    },
    toast(message, kind = 'info') {
      const t = h('div', { class: `toast ${kind}` }, message);
      toastHost.append(t);
      setTimeout(() => t.classList.add('leaving'), 3200);
      setTimeout(() => t.remove(), 3600);
    },
  };
  ctx.rerender();
  return ctx;
}
