import type { EventTemplate } from '../types';
import { hasAnyItem, hasItem, hasWeapon, inZone, isHungry, isHurt } from '../conditions';
import { AFTERNOON, ANY, DAY, GROUP, NIGHT, NORMAL } from './common';

/** Short beats that read naturally as a second or third action in a turn. */
const base = { modes: NORMAL, shape: 'unit', tags: ['followUp'] } as const satisfies Partial<EventTemplate>;

export const FOLLOW_UP_EVENTS: EventTemplate[] = [
  { ...base, id: 'followup.catch-breath', uSize: ANY, weight: 1, effects: [],
    text: '{U} {U#stops|stop} to catch {U.their} breath.' },
  { ...base, id: 'followup.freeze', uSize: ANY, weight: 1, effects: [],
    text: '{U} {U#freezes|freeze} at a sound, then slowly {U#relaxes|relax}.' },
  { ...base, id: 'followup.move-on', uSize: ANY, weight: 0.8, effects: [{ kind: 'move', who: 'U' }],
    text: '{U} {U#moves|move} on to {zone} before anyone can follow.' },
  { ...base, id: 'followup.cover-tracks', times: DAY, uSize: ANY, weight: 0.8, effects: [],
    text: '{U} {U#brushes|brush} away {U.their} tracks with a leafy branch.' },
  { ...base, id: 'followup.mud', times: DAY, uSize: ANY, weight: 0.6, effects: [],
    text: '{U} {U#smears|smear} mud over {U.their} skin for camouflage.' },
  { ...base, id: 'followup.doze', times: AFTERNOON, uSize: ANY, weight: 0.7, effects: [],
    text: '{U} {U#dozes|doze} off for a few precious minutes.' },
  { ...base, id: 'followup.lie-awake', activities: ['night'], times: NIGHT, uSize: ANY, weight: 0.9, effects: [],
    text: '{U} {U#lies|lie} awake, listening to the arena breathe.' },
  { ...base, id: 'followup.river-drink', uSize: ANY, weight: 1, when: c => inZone(c, 'river'),
    effects: [{ kind: 'drink', who: 'U' }],
    text: "{U} {U#drinks|drink} from the river while it's quiet." },
  { ...base, id: 'followup.check-snares', activities: ['snares'], weight: 0.8, when: c => hasItem(c.A, 'rope'), effects: [],
    text: '{A} {A#checks|check} {A.their} snares. All empty.' },
  { ...base, id: 'followup.whetstone', weight: 0.8, when: c => hasWeapon(c.A), effects: [],
    text: '{A} {A#runs|run} a flat stone along the edge of {A.their} {A.weapon}.' },
  { ...base, id: 'followup.clean-wound', weight: 0.3, when: c => isHurt(c.A), effects: [{ kind: 'heal', who: 'A' }],
    text: '{A} {A#cleans|clean} {A.their} wound and {A#wraps|wrap} it tightly.' },
  { ...base, id: 'followup.lookout-tree', times: DAY, weight: 0.6, effects: [],
    text: '{A} {A#climbs|climb} a tree to check whether anyone is following.' },
  { ...base, id: 'followup.repack', weight: 0.6, when: c => hasAnyItem(c.A), effects: [],
    text: '{A} {A#lays|lay} out {A.their} supplies and {A#repacks|repack} them carefully.' },
  { ...base, id: 'followup.stomach', weight: 0.8, when: c => isHungry(c.A), effects: [],
    text: '{A} {A#feels|feel} {A.their} stomach growl loudly enough to give {A.them} away.' },
  { ...base, id: 'followup.hand-signals', uSize: GROUP, roles: [{ key: 'A', from: 'U' }], weight: 0.7, effects: [],
    text: '{A} {A#works|work} out a set of hand signals with the others.' },
  { ...base, id: 'followup.watch-rota', activities: ['night'], times: NIGHT, uSize: GROUP, weight: 0.8, effects: [],
    text: '{U} take turns keeping watch.' },
];
