import type { AllianceRate, ArenaId, Deadliness, GameSettings, HazardFrequency, HazardId, Pace } from '../engine/types';
import { ARENA_IDS, ARENAS, hazardName } from '../engine/arenas';
import { applyPace, paceLabel } from '../engine/settings';
import type { AppCtx } from './app';
import { h } from './dom';

type Option<T extends string> = { value: T; label: string };

const PACE_OPTIONS: Option<Pace>[] = [
  { value: 'quick', label: 'Quick' }, { value: 'standard', label: 'Standard' }, { value: 'long', label: 'Long' },
];
const FREQUENCY_OPTIONS: Option<HazardFrequency>[] = [
  { value: 'never', label: 'Never' }, { value: 'rare', label: 'Rare' }, { value: 'normal', label: 'Normal' },
  { value: 'often', label: 'Often' }, { value: 'chaos', label: 'Chaos' },
];
const DEADLINESS_OPTIONS: Option<Deadliness>[] = [
  { value: 'gentle', label: 'Gentle' }, { value: 'normal', label: 'Normal' }, { value: 'brutal', label: 'Brutal' },
  { value: 'bloodbath', label: 'Bloodbath' },
];
const ALLIANCE_OPTIONS: Option<AllianceRate>[] = [
  { value: 'rare', label: 'Rare' }, { value: 'normal', label: 'Normal' }, { value: 'common', label: 'Common' },
];
const ARENA_OPTIONS: Option<ArenaId | 'random'>[] = [
  ...ARENA_IDS.map(id => ({ value: id, label: ARENAS[id].name })), { value: 'random', label: 'Random' },
];

/** A row of radio buttons styled as pills. `current` null leaves none pressed. */
function radios<T extends string>(
  name: string, label: string, options: Option<T>[], current: T | null, onPick: (v: T) => void, cls = 'segmented',
): HTMLElement {
  return h('div', { class: cls, role: 'radiogroup', 'aria-label': label },
    options.map(o => {
      const input = h('input', { type: 'radio', name, value: o.value, checked: o.value === current });
      input.addEventListener('change', () => onPick(o.value));
      return h('label', null, input, h('span', null, o.label));
    }));
}

function checkbox(name: string, label: string, checked: boolean, onToggle: (on: boolean) => void): HTMLElement {
  const input = h('input', { type: 'checkbox', name, value: name === 'hazard' ? undefined : 'on', checked });
  input.addEventListener('change', () => onToggle(input.checked));
  return h('label', { class: 'check' }, input, h('span', null, label));
}

const row = (label: string, control: HTMLElement | false, hint?: string) =>
  h('div', { class: 'setting-row' }, h('span', { class: 'setting-label' }, label), control, hint && h('p', { class: 'hint muted' }, hint));

/** The Arena panel on the setup screen: Simple (arena + pace) or Advanced (every option). */
export function renderArenaPanel(ctx: AppCtx): HTMLElement {
  const settings = ctx.setup.settings;
  const update = (next: GameSettings) => {
    ctx.setup = { ...ctx.setup, settings: next };
    ctx.saveSetup();
    ctx.rerender();
  };
  const updateAdvanced = (patch: Partial<GameSettings['advanced']>) =>
    update({ ...settings, advanced: { ...settings.advanced, ...patch } });

  const label = paceLabel(settings);
  const arena = settings.arena;
  const advanced = settings.mode === 'advanced';

  const hazardControls = () => {
    if (arena === 'random') return h('p', { class: 'muted hazards-random-note' }, 'Hazards depend on the arena rolled.');
    const off = new Set<HazardId>(settings.advanced.disabledHazards[arena] ?? []);
    return h('div', { class: 'hazard-list' },
      ARENAS[arena].hazards.map(({ id }) => {
        const box = checkbox('hazard', hazardName(arena, id), !off.has(id), on => {
          const next = new Set(off);
          if (on) next.delete(id); else next.add(id);
          const pool = ARENAS[arena].hazards.map(x => x.id).filter(x => next.has(x));
          updateAdvanced({ disabledHazards: { ...settings.advanced.disabledHazards, [arena]: pool } });
        });
        (box.querySelector('input') as HTMLInputElement).value = id;
        return box;
      }));
  };

  return h('section', { class: 'panel arena-panel' },
    h('div', { class: 'panel-head' },
      h('h3', null, 'Arena'),
      radios('arena-mode', 'Setup mode', [{ value: 'simple', label: 'Simple' }, { value: 'advanced', label: 'Advanced' }],
        settings.mode, mode => update({ ...settings, mode }))),
    radios('arena', 'Arena', ARENA_OPTIONS, arena, a => update({ ...settings, arena: a }), 'segmented choice-chips arena-choices'),
    h('p', { class: 'muted arena-blurb' },
      arena === 'random' ? 'A surprise: the arena is chosen when the Games begin.' : ARENAS[arena].blurb),
    row('Pace', h('div', { class: 'pace-row' },
      radios('pace', 'Pace', PACE_OPTIONS, label === 'custom' ? null : label, p => update(applyPace(settings, p))),
      label === 'custom' && h('span', { class: 'pace-custom tag' }, 'Custom'))),
    advanced && h('div', { class: 'arena-advanced' },
      row('Hazards here', hazardControls()),
      row('Hazard frequency', radios('hazardFrequency', 'Hazard frequency', FREQUENCY_OPTIONS, settings.advanced.hazardFrequency,
        v => updateAdvanced({ hazardFrequency: v }), 'segmented choice-chips')),
      row('Deadliness', radios('deadliness', 'Deadliness', DEADLINESS_OPTIONS, settings.advanced.deadliness,
        v => updateAdvanced({ deadliness: v }), 'segmented choice-chips')),
      row('Alliances', radios('alliances', 'Alliances', ALLIANCE_OPTIONS, settings.advanced.alliances,
        v => updateAdvanced({ alliances: v }), 'segmented choice-chips')),
      row('Events', h('div', { class: 'hazard-list' },
        checkbox('feast', 'The Feast', settings.advanced.feast, on => updateAdvanced({ feast: on })),
        checkbox('shrink', 'The Arena Shrinks', settings.advanced.shrink, on => updateAdvanced({ shrink: on }))),
      'Even when The Arena Shrinks is off, it still happens from Day 30.')));
}
