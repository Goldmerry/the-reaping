import type { EventTemplate } from '../types';
import { GROUP, NIGHT, NORMAL } from './common';

/** Only used when every living tribute is in one alliance. */
export const FINAL_EVENTS: EventTemplate[] = [
  {
    id: 'final.parting', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 1, tags: ['finalBreak'],
    effects: [{ kind: 'disband', who: 'U', reason: 'final' }, { kind: 'move', who: 'A' }],
    text: 'With only {U} left in the arena, the alliance can\'t last. {A} is the first to walk away, heading for {zone}.',
  },
  {
    id: 'final.handshake', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 1, tags: ['finalBreak'],
    effects: [{ kind: 'disband', who: 'U', reason: 'final' }, { kind: 'move', who: 'A' }],
    text: '{U} agree that only one of them can go home. They shake hands, and {A} sets off for {zone}.',
  },
  {
    id: 'final.last-meal', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 0.8, tags: ['finalBreak'],
    effects: [{ kind: 'eat', who: 'U' }, { kind: 'disband', who: 'U', reason: 'final' }, { kind: 'move', who: 'A' }],
    text: '{U} share one last meal together. In the morning, {A} is gone, and footprints lead toward {zone}.',
  },
  {
    id: 'final.night-slip', modes: NORMAL, times: NIGHT, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 0.8, tags: ['finalBreak'],
    effects: [{ kind: 'leave', who: 'A', reason: 'final' }, { kind: 'move', who: 'A' }],
    text: 'Knowing what has to come next, {A} slips away from the others in the night and heads for {zone}.',
  },
  {
    id: 'final.first-strike', modes: NORMAL, shape: 'unit', uSize: GROUP, roles: [{ key: 'A', from: 'U' }, { key: 'B', from: 'U' }],
    weight: 0.7, tags: ['finalBreak', 'betrayal'],
    effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'betrayed by an ally' }, { kind: 'disband', who: 'U', reason: 'final' }],
    text: '{A} {A#knows|know} only one of them can win, and strikes first. {B} never sees it coming.',
  },
];
