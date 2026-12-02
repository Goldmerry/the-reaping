import { coerceSettings } from '../engine/settings';
import pkg from '../../package.json';
import type { Gender, ImageRef, Setup, TributeSetup } from '../engine/types';
import { validateSetup } from '../engine/setup';
import { ImportError, MESSAGES } from './errors';

/** v2 adds game settings (arena, pace, Advanced options). v1 files load with default settings. */
export const SETUP_FORMAT = 2;
export const APP_VERSION: string = pkg.version;

const GENDERS: Gender[] = ['male', 'female', 'nonbinary'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Parses JSON and checks the envelope's type and version. */
export function readEnvelope(text: string, type: string, wrongType: string, maxVersion = SETUP_FORMAT): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError(MESSAGES.unreadable);
  }
  if (!isObj(data)) throw new ImportError(MESSAGES.unreadable);
  if (data.type !== type) throw new ImportError(wrongType);
  if (typeof data.formatVersion !== 'number' || data.formatVersion < 1) throw new ImportError(MESSAGES.unreadable);
  if (data.formatVersion > maxVersion) throw new ImportError(MESSAGES.newer);
  return data;
}

export function parseImage(v: unknown): ImageRef | null {
  if (v === null || v === undefined) return null;
  if (!isObj(v)) throw new Error('bad image');
  if (v.kind === 'data' && typeof v.dataUrl === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v.dataUrl)) {
    return { kind: 'data', dataUrl: v.dataUrl };
  }
  if (v.kind === 'url' && typeof v.url === 'string' && /^https?:\/\//i.test(v.url)) return { kind: 'url', url: v.url };
  throw new Error('bad image');
}

function parseTribute(v: unknown): TributeSetup {
  if (!isObj(v) || typeof v.name !== 'string' || !GENDERS.includes(v.gender as Gender)) throw new Error('bad tribute');
  return { name: v.name, gender: v.gender as Gender, image: parseImage(v.image) };
}

/** Validates an untrusted setup object. Throws ImportError. */
export function coerceSetup(v: unknown): Setup {
  let setup: Setup;
  try {
    if (!isObj(v) || !Number.isInteger(v.districtCount) || !Number.isInteger(v.perDistrict) || !Array.isArray(v.tributes)) {
      throw new Error('bad shape');
    }
    setup = {
      districtCount: v.districtCount as number,
      perDistrict: v.perDistrict as number,
      tributes: v.tributes.map(row => {
        if (!Array.isArray(row)) throw new Error('bad row');
        return row.map(parseTribute);
      }),
      settings: coerceSettings(v.settings),
    };
  } catch {
    throw new ImportError(MESSAGES.invalidSetup);
  }
  const problems = validateSetup(setup);
  if (problems.length > 0) throw new ImportError(`${MESSAGES.invalidSetup} ${problems.join(' ')}`);
  return setup;
}

export function serializeSetup(s: Setup): string {
  return JSON.stringify({ type: 'hgs-setup', formatVersion: SETUP_FORMAT, appVersion: APP_VERSION, setup: s });
}

export function parseSetup(text: string): Setup {
  const data = readEnvelope(text, 'hgs-setup', MESSAGES.notSetup);
  return coerceSetup(data.setup);
}
