import type { Setup } from '../engine/types';
import { ImportError, MESSAGES } from './errors';
import { coerceSetup } from './setupFile';

/** HGS2 codes carry settings; HGS1 codes (same payload, no settings) still load with defaults. */
const PREFIX = 'HGS2:';
const ACCEPTED = ['HGS1:', 'HGS2:'];

export function canEncodeAsCode(s: Setup): boolean {
  return !s.tributes.flat().some(t => t.image?.kind === 'data');
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}

/** A compact, copy-pasteable code for setups without uploaded images. */
export async function encodeSetupCode(s: Setup): Promise<string> {
  if (!canEncodeAsCode(s)) throw new Error('Setups with uploaded photos can only be shared as a file.');
  const json = new TextEncoder().encode(JSON.stringify(s));
  return PREFIX + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeSetupCode(code: string): Promise<Setup> {
  const trimmed = code.replace(/\s+/g, '');
  const prefix = ACCEPTED.find(p => trimmed.startsWith(p));
  if (!prefix) throw new ImportError(MESSAGES.badCode);
  let parsed: unknown;
  try {
    const bytes = await pipe(fromBase64Url(trimmed.slice(prefix.length)), new DecompressionStream('deflate-raw'));
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ImportError(MESSAGES.badCode);
  }
  try {
    return coerceSetup(parsed);
  } catch {
    throw new ImportError(MESSAGES.badCode);
  }
}
