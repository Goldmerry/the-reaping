import type { EventTemplate, HazardId } from '../../src/engine/types';
import { canAlly } from '../../src/engine/conditions';

const ALL_HAZARDS: HazardId[] = ['wildfire', 'flood', 'fog', 'mutts', 'quake', 'freeze', 'convergence'];

export const FLAVOR: EventTemplate = {
  id: 'test.flavor', modes: ['opening', 'normal', 'feast', 'arena'], hazards: ALL_HAZARDS,
  shape: 'unit', uSize: [1, 6], weight: 1, effects: [], text: '{U} {U#waits|wait} quietly.',
};
export const KILL: EventTemplate = {
  id: 'test.kill', modes: ['opening', 'normal', 'feast', 'arena'], hazards: ALL_HAZARDS,
  shape: 'meet', uSize: [1, 6], vSize: [1, 6], weight: 1,
  effects: [{ kind: 'kill', who: 'B', by: 'A', cause: 'struck down' }], text: '{A} kills {B}.',
};
export const ALLY: EventTemplate = {
  id: 'test.ally', modes: ['opening', 'normal'], shape: 'meet', uSize: [1, 5], vSize: [1, 1],
  when: canAlly, weight: 1, effects: [{ kind: 'ally', a: 'U', b: 'V' }], text: '{U} and {V} team up.', tags: ['formsAlliance'],
};
export const FINAL: EventTemplate = {
  id: 'test.final', modes: ['normal'], shape: 'unit', uSize: [2, 6], weight: 1,
  effects: [{ kind: 'disband', who: 'U', reason: 'final' }, { kind: 'move', who: 'U' }],
  text: '{U} {U#part|part} ways for the last time.', tags: ['finalBreak'],
};

export const TEST_TEMPLATES: readonly EventTemplate[] = [FLAVOR, KILL, ALLY, FINAL];
