import { MAX_SPONSOR_NAME, MAX_SPONSORS } from '../session/sponsors';
export type Speed = 'slow' | 'normal' | 'fast';
export interface Prefs {
  autoplay: boolean;
  speed: Speed;
  /** Sponsors (picking tributes before the Games) is on for this device. */
  sponsors: boolean;
  /** Sponsor names remembered for the next Choose your Sponsors screen. */
  sponsorNames: string[];
}

export const DEFAULT_PREFS: Prefs = { autoplay: false, speed: 'normal', sponsors: false, sponsorNames: [] };
/** Time between reveal steps while autoplay is on. Fallen screens are held for twice as long. */
export const STEP_MS: Record<Speed, number> = { slow: 2400, normal: 1500, fast: 700 };
export const SPEEDS: { value: Speed; label: string }[] = [
  { value: 'slow', label: 'Slow' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' },
];

function cleanNames(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== 'string') continue;
    const name = x.trim();
    if (name.length === 0 || name.length > MAX_SPONSOR_NAME || out.some(n => n.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
  }
  return out.slice(0, MAX_SPONSORS);
}

export function coercePrefs(v: unknown): Prefs {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return {
    autoplay: o.autoplay === true,
    speed: o.speed === 'slow' || o.speed === 'fast' ? o.speed : 'normal',
    sponsors: o.sponsors === true,
    sponsorNames: cleanNames(o.sponsorNames),
  };
}

/** A single pending timer: scheduling again replaces any tick that hasn't fired yet. */
export class AutoplayController {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly tick: () => void) {}

  schedule(ms: number): void {
    this.cancel();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.tick();
    }, ms);
  }

  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
