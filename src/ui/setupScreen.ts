import type { Gender, TributeSetup } from '../engine/types';
import { LIMITS, randomizeSetup, randomizeTribute, resizeSetup, validateSetup } from '../engine/setup';
import { createRng, randomSeed } from '../engine/rng';
import { ImportError } from '../io/errors';
import { parseSetup, serializeSetup } from '../io/setupFile';
import { canEncodeAsCode, decodeSetupCode, encodeSetupCode } from '../io/textCode';
import { parseRecording } from '../io/recording';
import { exportFile } from '../io/exportFile';
import { startLive } from '../session/session';
import type { AppCtx } from './app';
import { h, icon, ICONS } from './dom';
import { placeholderAvatar, portrait } from './portrait';
import { fileToSquareJpeg } from './images';
import { renderArenaPanel } from './arenaPanel';
import { creditLine } from './credit';
import { openSponsors } from './sponsorsScreen';

const GENDERS: { value: Gender; label: string; title: string }[] = [
  { value: 'male', label: 'M', title: 'Male (he/him)' },
  { value: 'female', label: 'F', title: 'Female (she/her)' },
  { value: 'nonbinary', label: 'NB', title: 'Nonbinary (they/them)' },
];

// Transient UI state that survives re-renders but not reloads.
const ui = { importOpen: false, shownCode: null as string | null, linkOpen: new Set<string>(), reserve: [] as TributeSetup[][], recordingError: null as string | null };

/** Resizes the cast without losing anyone: trimmed tributes are kept in memory and come back if the cast grows again. */
function resizeKeeping(ctx: AppCtx, districts: number, per: number): void {
  ctx.setup.tributes.forEach((row, d) => row.forEach((t, slot) => { (ui.reserve[d] ??= [])[slot] = t; }));
  ctx.setup = resizeSetup({ ...ctx.setup, tributes: ui.reserve }, districts, per);
  ctx.saveSetup();
  ctx.rerender();
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const errorMessage = (e: unknown) => (e instanceof ImportError ? e.message : 'Something went wrong reading that.');

/** Loads a setup from a file's text or a pasted setup code. Shows errors inline; never touches the setup on failure. */
export async function handleImportText(ctx: AppCtx, text: string): Promise<void> {
  try {
    // Files are JSON; anything else is treated as a pasted setup code.
    const setup = text.trim().startsWith('{') ? parseSetup(text) : await decodeSetupCode(text);
    ctx.setup = setup;
    ui.reserve = [];
    ctx.importError = null;
    ui.importOpen = false;
    ctx.saveSetup();
    ctx.rerender();
    ctx.toast('Setup loaded.');
  } catch (e) {
    ctx.importError = errorMessage(e);
    ui.importOpen = true;
    ctx.rerender();
  }
}

/** There is one session slot: replacing a resumable Games needs the user's OK. */
function okToReplace(ctx: AppCtx): boolean {
  if (!ctx.resumable) return true;
  const what = ctx.resumable.kind === 'replay' ? 'the recording you were watching' : 'your Games in progress';
  return window.confirm(`This will end ${what}. Continue?`);
}

export async function handleRecordingText(ctx: AppCtx, text: string): Promise<void> {
  try {
    const recording = parseRecording(text);
    if (!okToReplace(ctx)) return;
    ui.recordingError = null;
    ctx.setSession({ kind: 'replay', recording, cursor: 0 });
    ctx.show('session');
  } catch (e) {
    ui.recordingError = errorMessage(e);
    ctx.rerender();
  }
}

function filePicker(accept: string, onFile: (f: File) => void): HTMLInputElement {
  const input = h('input', { type: 'file', accept, class: 'visually-hidden', tabindex: '-1' });
  input.addEventListener('change', () => {
    const f = input.files?.[0];
    if (f) onFile(f);
    input.value = '';
  });
  return input;
}

function tributeCard(ctx: AppCtx, d: number, slot: number, t: TributeSetup): HTMLElement {
  const key = `${d}-${slot}`;
  // Same key as the tribute's id once the Games start, so placeholder colors match.
  const colorKey = `t${d * ctx.setup.perDistrict + slot}`;
  const pic = portrait(t.image, t.name, colorKey, { size: 'lg' });

  const nameInput = h('input', {
    class: 'name', type: 'text', value: t.name, maxlength: String(LIMITS.maxName), placeholder: 'Random name',
    'aria-label': `District ${d + 1} tribute ${slot + 1} name`, autocomplete: 'off', spellcheck: 'false',
  });
  nameInput.addEventListener('input', () => {
    t.name = nameInput.value;
    ctx.saveSetup();
    if (!t.image) pic.querySelector('img')?.setAttribute('src', placeholderAvatar(t.name, colorKey));
  });

  const gender = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Gender' },
    GENDERS.map(g => {
      const input = h('input', { type: 'radio', name: `g-${key}`, value: g.value, checked: t.gender === g.value });
      input.addEventListener('change', () => { t.gender = g.value; ctx.saveSetup(); });
      return h('label', { title: g.title }, input, h('span', null, g.label));
    }));

  const upload = filePicker('image/*', async file => {
    try {
      t.image = { kind: 'data', dataUrl: await fileToSquareJpeg(file) };
      ctx.saveSetup();
      ctx.rerender();
    } catch (e) {
      ctx.toast(errorMessage(e), 'error');
    }
  });

  const actions = h('div', { class: 'card-actions' },
    h('button', { type: 'button', class: 'icon-btn', title: 'Upload a picture', onclick: () => upload.click() }, icon(ICONS.upload), h('span', null, 'Photo')),
    h('button', {
      type: 'button', class: `icon-btn${ui.linkOpen.has(key) ? ' active' : ''}`, title: 'Use an image link',
      onclick: () => { if (ui.linkOpen.has(key)) ui.linkOpen.delete(key); else ui.linkOpen.add(key); ctx.rerender(); },
    }, icon(ICONS.link), h('span', null, 'Link')),
    t.image && h('button', {
      type: 'button', class: 'icon-btn', title: 'Remove picture',
      onclick: () => { t.image = null; ctx.saveSetup(); ctx.rerender(); },
    }, icon(ICONS.x), h('span', null, 'Clear')),
    h('button', {
      type: 'button', class: 'icon-btn', title: 'Random name and gender',
      onclick: () => {
        const taken = new Set(ctx.setup.tributes.flat().map(x => x.name).filter(Boolean));
        taken.delete(t.name);
        Object.assign(t, randomizeTribute(t, createRng(randomSeed()), taken));
        ctx.saveSetup();
        ctx.rerender();
      },
    }, icon(ICONS.dice), h('span', null, 'Random')),
    upload,
  );

  let linkRow: HTMLElement | null = null;
  if (ui.linkOpen.has(key)) {
    const urlInput = h('input', {
      type: 'url', placeholder: 'https://…', value: t.image?.kind === 'url' ? t.image.url : '', 'aria-label': 'Image link',
    });
    const apply = () => {
      const url = urlInput.value.trim();
      if (!/^https?:\/\//i.test(url)) { ctx.toast('Image links must start with http:// or https://', 'error'); return; }
      t.image = { kind: 'url', url };
      ui.linkOpen.delete(key);
      ctx.saveSetup();
      ctx.rerender();
    };
    urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
    linkRow = h('div', { class: 'link-row' }, urlInput, h('button', { type: 'button', class: 'btn small', onclick: apply }, 'Use'));
  }

  return h('div', { class: 'tribute-card' }, pic, h('div', { class: 'fields' }, nameInput, gender, actions, linkRow));
}

function importPanel(ctx: AppCtx): HTMLElement {
  const fileInput = filePicker('.json,application/json', async f => handleImportText(ctx, await f.text()));
  const codeArea = h('textarea', { rows: '3', placeholder: 'Paste a setup code (starts with HGS1:)', 'aria-label': 'Setup code', spellcheck: 'false' });
  return h('section', { class: 'panel import-panel' },
    h('div', { class: 'panel-head' },
      h('h3', null, 'Import a setup'),
      h('button', { type: 'button', class: 'icon-btn', title: 'Close', onclick: () => { ui.importOpen = false; ctx.importError = null; ctx.rerender(); } }, icon(ICONS.x))),
    ctx.importError && h('p', { class: 'import-error', role: 'alert' }, ctx.importError),
    h('div', { class: 'import-options' },
      h('div', null,
        h('p', { class: 'muted' }, 'Load a setup file someone shared with you.'),
        h('button', { type: 'button', class: 'btn', onclick: () => fileInput.click() }, icon(ICONS.upload), 'Choose setup file'),
        fileInput),
      h('div', null,
        h('p', { class: 'muted' }, 'Or paste a setup code.'),
        codeArea,
        h('button', { type: 'button', class: 'btn', onclick: () => handleImportText(ctx, codeArea.value) }, 'Load code'))));
}

function codePanel(ctx: AppCtx, code: string): HTMLElement {
  const area = h('textarea', { rows: '3', readonly: true, 'aria-label': 'Setup code' });
  area.value = code;
  queueMicrotask(() => area.select());
  return h('section', { class: 'panel' },
    h('div', { class: 'panel-head' },
      h('h3', null, 'Your setup code'),
      h('button', { type: 'button', class: 'icon-btn', title: 'Close', onclick: () => { ui.shownCode = null; ctx.rerender(); } }, icon(ICONS.x))),
    h('p', { class: 'muted' }, 'Copy this and send it to a friend. They can paste it under Import.'),
    area);
}

async function copyCode(ctx: AppCtx): Promise<void> {
  if (!canEncodeAsCode(ctx.setup)) {
    ctx.toast('Setups with uploaded photos can only be shared as a file. Use Export instead.', 'error');
    return;
  }
  let code: string;
  try {
    code = await encodeSetupCode(ctx.setup);
  } catch {
    ctx.toast("Couldn't make a setup code in this browser. Use Export instead.", 'error');
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    ctx.toast('Setup code copied.');
  } catch {
    ui.shownCode = code;
    ctx.rerender();
  }
}

/** The Sponsors switch: a device preference, never part of the setup. */
function sponsorsPanel(ctx: AppCtx): HTMLElement {
  const box = h('input', { type: 'checkbox', name: 'sponsors-toggle', checked: ctx.prefs.sponsors }) as HTMLInputElement;
  box.addEventListener('change', () => { ctx.prefs = { ...ctx.prefs, sponsors: box.checked }; ctx.savePrefs(); });
  return h('section', { class: 'panel sponsors-panel' },
    h('label', { class: 'check' }, box, h('span', null, h('strong', null, 'Sponsors'))),
    h('p', { class: 'muted hint' }, 'Friends each pick a tribute to back before the Games begin.'));
}

export function renderSetupScreen(ctx: AppCtx): HTMLElement {
  const s = ctx.setup;
  const problems = validateSetup(s);
  const recordingInput = filePicker('.json,application/json', async f => handleRecordingText(ctx, await f.text()));

  const select = (name: string, label: string, value: number, lo: number, hi: number, onChange: (v: number) => void) => {
    const el = h('select', { name, 'aria-label': label }, range(lo, hi).map(n => h('option', { value: String(n), selected: n === value }, String(n))));
    el.value = String(value);
    el.addEventListener('change', () => onChange(Number(el.value)));
    return h('label', { class: 'field' }, h('span', null, label), el);
  };

  const resume = ctx.resumable && h('div', { class: 'banner' },
    h('span', null, ctx.resumable.kind === 'replay' ? 'You were in the middle of watching a recording.' : 'You have Games in progress.'),
    h('div', { class: 'banner-actions' },
      h('button', { type: 'button', class: 'btn primary small', onclick: () => { const r = ctx.resumable!; ctx.setSession(r); ctx.show('session'); } }, 'Resume'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: () => { ctx.setSession(null); ctx.rerender(); } }, 'Discard')));

  const storage = ctx.storageNotice && h('div', { class: 'banner subtle' },
    h('span', null, 'Autosave is off in this browser. Export your setup to keep it.'),
    h('button', { type: 'button', class: 'icon-btn', title: 'Dismiss', onclick: () => { ctx.storageNotice = false; ctx.rerender(); } }, icon(ICONS.x)));

  const controls = h('section', { class: 'panel controls' },
    h('div', { class: 'counts' },
      select('districts', 'Districts', s.districtCount, LIMITS.minDistricts, LIMITS.maxDistricts, v => resizeKeeping(ctx, v, s.perDistrict)),
      select('per', 'Tributes per District', s.perDistrict, LIMITS.minPer, LIMITS.maxPer, v => resizeKeeping(ctx, s.districtCount, v)),
      h('p', { class: 'total muted' }, `${s.districtCount * s.perDistrict} tributes`)),
    h('div', { class: 'toolbar' },
      h('button', { type: 'button', class: 'btn randomize-all', onclick: () => { ctx.setup = randomizeSetup(s, createRng(randomSeed())); ctx.saveSetup(); ctx.rerender(); } }, icon(ICONS.dice), 'Randomize all'),
      h('button', { type: 'button', class: 'btn', onclick: () => { ui.importOpen = !ui.importOpen; ctx.importError = null; ctx.rerender(); } }, icon(ICONS.upload), 'Import'),
      h('button', { type: 'button', class: 'btn', onclick: () => exportFile('the-reaping.setup.json', serializeSetup(ctx.setup), 'application/json') }, icon(ICONS.download), 'Export'),
      h('button', {
        type: 'button', class: 'btn', onclick: () => void copyCode(ctx),
        title: canEncodeAsCode(s) ? 'Copy a short code you can paste to a friend' : 'Setups with uploaded photos can only be shared as a file',
        'aria-disabled': canEncodeAsCode(s) ? undefined : 'true',
      }, icon(ICONS.copy), 'Copy code'),
      h('button', { type: 'button', class: 'btn', onclick: () => recordingInput.click() }, icon(ICONS.film), 'Watch a recording'),
      recordingInput));

  const districts = h('div', { class: 'districts' },
    s.tributes.map((row, d) => h('section', { class: 'district' },
      h('h2', null, h('span', { class: 'district-label' }, 'District'), h('span', { class: 'district-num' }, String(d + 1))),
      h('div', { class: 'tribute-grid' }, row.map((t, slot) => tributeCard(ctx, d, slot, t))))));

  const start = h('div', { class: 'start-bar' },
    problems.length > 0 && h('ul', { class: 'problems' }, problems.map(p => h('li', null, p))),
    h('button', {
      type: 'button', class: 'btn primary start', disabled: problems.length > 0,
      onclick: () => {
        if (!okToReplace(ctx)) return;
        if (ctx.prefs.sponsors) { openSponsors(ctx, ctx.setup, null); return; }
        ctx.setSession(startLive(ctx.setup, randomSeed()));
        ctx.show('session');
      },
    }, icon(ICONS.play), 'Begin the Games'));

  return h('main', { class: 'screen setup-screen' },
    h('header', { class: 'app-header' },
      h('h1', null, 'The ', h('span', null, 'Reaping')),
      h('p', { class: 'muted' }, 'Name your tributes, give them faces, and send them into the arena.')),
    resume, storage,
    controls,
    renderArenaPanel(ctx),
    sponsorsPanel(ctx),
    ui.recordingError && h('div', { class: 'banner error recording-error', role: 'alert' },
      h('span', null, `Couldn't open that recording. ${ui.recordingError}`),
      h('button', { type: 'button', class: 'icon-btn', title: 'Dismiss', onclick: () => { ui.recordingError = null; ctx.rerender(); } }, icon(ICONS.x))),
    ui.importOpen && importPanel(ctx),
    ui.shownCode && codePanel(ctx, ui.shownCode),
    districts,
    creditLine(),
    start);
}
