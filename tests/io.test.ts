import { test, expect, describe } from 'vitest';
import { serializeSetup, parseSetup } from '../src/io/setupFile';
import { canEncodeAsCode, encodeSetupCode, decodeSetupCode } from '../src/io/textCode';
import { makeRecording, serializeRecording, parseRecording } from '../src/io/recording';
import { ImportError } from '../src/io/errors';
import { safeFileName } from '../src/io/exportFile';
import { defaultSetup, randomizeSetup, resizeSetup } from '../src/engine/setup';
import { advance, newGame } from '../src/engine/game';
import { createRng } from '../src/engine/rng';
import type { GameSettings, Setup } from '../src/engine/types';
import { defaultRules, defaultSettings } from '../src/engine/settings';
import pkg from '../package.json';

function sampleSetup(): Setup {
  const s = randomizeSetup(resizeSetup(defaultSetup(), 3, 2), createRng(4));
  s.tributes[0]![0]!.image = { kind: 'url', url: 'https://example.com/a.png' };
  return s;
}
function finishedGame() {
  const g = newGame(randomizeSetup(defaultSetup(), createRng(9)), 9);
  while (!g.over) advance(g);
  return g;
}
function expectImportError(fn: () => unknown, message: string) {
  let err: unknown;
  try { fn(); } catch (e) { err = e; }
  expect(err).toBeInstanceOf(ImportError);
  expect((err as Error).message).toBe(message);
}

test('setup file round-trips', () => {
  const s = sampleSetup();
  const text = serializeSetup(s);
  const parsed = JSON.parse(text);
  expect(parsed).toMatchObject({ type: 'hgs-setup', formatVersion: 2, appVersion: pkg.version });
  expect(parseSetup(text)).toEqual(s);
});

test('rejects wrong type', () => {
  const rec = serializeRecording(makeRecording(finishedGame()));
  expectImportError(() => parseSetup(rec), "This file isn't a setup.");
  expectImportError(() => parseRecording(serializeSetup(sampleSetup())), "This file isn't a recording.");
});

test('rejects newer formatVersion', () => {
  const obj = JSON.parse(serializeSetup(sampleSetup()));
  obj.formatVersion = 3;
  expectImportError(() => parseSetup(JSON.stringify(obj)), 'This file was made with a newer version of The Reaping.');
});

test('rejects corrupt JSON', () => {
  expectImportError(() => parseSetup('{"type": "hgs-setup", '), "This file couldn't be read.");
  expectImportError(() => parseRecording('not json'), "This file couldn't be read.");
});

test('rejects out-of-limit counts and malformed tributes', () => {
  const obj = JSON.parse(serializeSetup(sampleSetup()));
  obj.setup.districtCount = 99;
  expect(() => parseSetup(JSON.stringify(obj))).toThrow(ImportError);
  const obj2 = JSON.parse(serializeSetup(sampleSetup()));
  obj2.setup.tributes[0][0].gender = 'robot';
  expect(() => parseSetup(JSON.stringify(obj2))).toThrow(ImportError);
  const obj3 = JSON.parse(serializeSetup(sampleSetup()));
  obj3.setup.tributes[0][0].image = { kind: 'url', url: 'javascript:alert(1)' };
  expect(() => parseSetup(JSON.stringify(obj3))).toThrow(ImportError);
});

test('text code round-trips', async () => {
  const s = sampleSetup();
  const code = await encodeSetupCode(s);
  expect(code.startsWith('HGS2:')).toBe(true);
  expect(code).toMatch(/^HGS2:[A-Za-z0-9_-]+$/);
  expect(await decodeSetupCode(`  ${code}\n`)).toEqual(s);
});

test('canEncodeAsCode is false with data images', () => {
  const s = sampleSetup();
  expect(canEncodeAsCode(s)).toBe(true);
  s.tributes[1]![1]!.image = { kind: 'data', dataUrl: 'data:image/jpeg;base64,AAAA' };
  expect(canEncodeAsCode(s)).toBe(false);
  return expect(encodeSetupCode(s)).rejects.toThrow();
});

test('rejects garbled code', async () => {
  await expect(decodeSetupCode('HGS1:not-really-a-code')).rejects.toThrow("That setup code isn't valid.");
  await expect(decodeSetupCode('hello')).rejects.toThrow("That setup code isn't valid.");
  await expect(decodeSetupCode('hello')).rejects.toBeInstanceOf(ImportError);
});

test('recording round-trips and equals makeRecording', () => {
  const g = finishedGame();
  const r = makeRecording(g);
  expect(r.type).toBe('hgs-recording');
  expect(r.cast).toHaveLength(24);
  expect(r.phases).toEqual(g.log);
  expect(r.stats.victorId).toBe(g.victorId);
  expect(parseRecording(serializeRecording(r))).toEqual(r);
});

test('makeRecording throws before the end', () => {
  expect(() => makeRecording(newGame(defaultSetup(), 1))).toThrow();
});

test('safeFileName', () => {
  expect(safeFileName('My Games! #1')).toBe('my-games-1');
  expect(safeFileName('   ')).toBe('the-reaping');
});

describe('damaged recordings are rejected at import', () => {
  const base = () => JSON.parse(serializeRecording(makeRecording(finishedGame())));
  const cases: [string, (r: any) => void][] = [
    ['missing alliances', r => { delete r.stats.alliances; }],
    ['non-string cause', r => { r.stats.placements[1].cause = 42; }],
    ['bad placement time', r => { r.stats.placements[1].time = 'evening'; }],
    ['non-object placements', r => { r.stats.placements = [1, 2]; }],
    ['placement for unknown tribute', r => { r.stats.placements[1].id = 'nobody'; }],
    ['missing phase time', r => { delete r.phases[0].time; }],
    ['bad phase mode', r => { r.phases[0].mode = 'party'; }],
    ['bad alliance reason', r => { if (r.stats.alliances.length) r.stats.alliances[0].ended = { day: 1, time: 'night', reason: 'nap' }; else r.stats.alliances = [{ id: 'a', members: 'x' }]; }],
    ['formatVersion 0', r => { r.formatVersion = 0; }],
  ];
  for (const [name, mutate] of cases) {
    test(name, () => {
      const r = base();
      mutate(r);
      expect(() => parseRecording(JSON.stringify(r))).toThrow(ImportError);
    });
  }
});

describe('recording format v3', () => {
  test('recording v3 round-trips', () => {
    const r = makeRecording(finishedGame());
    expect(r.formatVersion).toBe(3);
    expect(parseRecording(serializeRecording(r))).toEqual(r);
  });
  test('the pre-upgrade v1 fixture parses and converts', async () => {
    const fs = await import('node:fs');
    const text = fs.readFileSync('tests/fixtures/v1-recording.json', 'utf8');
    const raw = JSON.parse(text);
    const r = parseRecording(text);
    expect(r.phases).toHaveLength(raw.phases.length);
    r.phases.forEach((p, i) => {
      const oldTexts = raw.phases[i].events.map((e: { text: string }) => e.text);
      expect(p.sections.map(s => s.actions[0]!.text)).toEqual(oldTexts);
      expect(p.sections.every(s => s.actions.length === 1 && s.kind === 'unit' && s.zone === null)).toBe(true);
    });
    expect(r.stats).toEqual(raw.stats);
  });
  test('rejects formatVersion 4', () => {
    const r = JSON.parse(serializeRecording(makeRecording(finishedGame())));
    r.formatVersion = 4;
    expectImportError(() => parseRecording(JSON.stringify(r)), 'This file was made with a newer version of The Reaping.');
  });
  test('rejects encounter section without exactly one clash', () => {
    const r = JSON.parse(serializeRecording(makeRecording(finishedGame())));
    const s = r.phases[0].sections[0];
    s.kind = 'encounter'; s.sideB = []; s.actions = s.actions.map((a: { step: string }) => ({ ...a, step: 'solo' }));
    expect(() => parseRecording(JSON.stringify(r))).toThrow(ImportError);
  });
  test('rejects unknown step', () => {
    const r = JSON.parse(serializeRecording(makeRecording(finishedGame())));
    r.phases[0].sections[0].actions[0].step = 'dance';
    expect(() => parseRecording(JSON.stringify(r))).toThrow(ImportError);
  });
  test('rejects unknown zone', () => {
    const r = JSON.parse(serializeRecording(makeRecording(finishedGame())));
    r.phases[0].sections[0].zone = 'moon';
    expect(() => parseRecording(JSON.stringify(r))).toThrow(ImportError);
  });
  test('setup files are format 2', () => {
    expect(JSON.parse(serializeSetup(sampleSetup())).formatVersion).toBe(2);
  });
});

test('a v1 recording cannot smuggle in unvalidated sections', async () => {
  const fs = await import('node:fs');
  const raw = JSON.parse(fs.readFileSync('tests/fixtures/v1-recording.json', 'utf8'));
  raw.phases[0].sections = [{ kind: 'bogus', sideA: ['nobody'], actions: 'x' }];
  const r = parseRecording(JSON.stringify(raw));
  expect(r.phases[0]!.sections.every(s => s.kind === 'unit' && Array.isArray(s.actions))).toBe(true);
  expect(r.phases[0]!.sections.map(s => s.actions[0]!.text)).toEqual(raw.phases[0].events.map((e: { text: string }) => e.text));
});

// ---------- Arenas and settings in files ----------
const readFixture = async (name: string) => (await import('node:fs')).readFileSync(`tests/fixtures/${name}`, 'utf8');
const customSettings = (): GameSettings => ({
  ...defaultSettings(), mode: 'advanced', arena: 'frozen', pace: 'long',
  advanced: { ...defaultSettings().advanced, deadliness: 'brutal', feast: false, disabledHazards: { frozen: ['blizzard'] } },
});

describe('settings travel with setups', () => {
  test('v1 setup file loads with default settings', async () => {
    const s = parseSetup(await readFixture('v1-setup.json'));
    expect(s.settings).toEqual(defaultSettings());
    expect(s.tributes.flat().length).toBe(24);
  });
  test('v1 code loads with default settings', async () => {
    const s = await decodeSetupCode(await readFixture('v1-code.txt'));
    expect(s.settings).toEqual(defaultSettings());
  });
  test('setup v2 round trip keeps every setting', () => {
    const s = { ...sampleSetup(), settings: customSettings() };
    expect(parseSetup(serializeSetup(s))).toEqual(s);
  });
  test('invalid settings in a file fall back to defaults', () => {
    const raw = JSON.parse(serializeSetup(sampleSetup()));
    raw.setup.settings = { arena: 'mars', pace: 7 };
    expect(parseSetup(JSON.stringify(raw)).settings).toEqual(defaultSettings());
  });
  test('HGS2 code starts with HGS2: and round-trips settings', async () => {
    const s = { ...sampleSetup(), settings: customSettings() };
    const code = await encodeSetupCode(s);
    expect(code.startsWith('HGS2:')).toBe(true);
    expect((await decodeSetupCode(code)).settings).toEqual(customSettings());
  });
  test('random survives a code round trip', async () => {
    const s = { ...sampleSetup(), settings: { ...defaultSettings(), arena: 'random' as const } };
    expect((await decodeSetupCode(await encodeSetupCode(s))).settings.arena).toBe('random');
  });
});

describe('recordings carry their arena', () => {
  const frozenGame = () => {
    const setup = { ...randomizeSetup(defaultSetup(), createRng(3)), settings: { ...defaultSettings(), arena: 'frozen' as const } };
    const g = newGame(setup, 3);
    while (!g.over) advance(g);
    return g;
  };
  test('recording v3 round trip keeps arena and rules', () => {
    const g = frozenGame();
    const r = makeRecording(g);
    expect(r.arena).toBe('frozen');
    expect(r.rules).toEqual(g.rules);
    expect(parseRecording(serializeRecording(r))).toEqual(r);
  });
  test('v1 and v2 recordings import as wilds', async () => {
    expect(parseRecording(await readFixture('v1-recording.json')).arena).toBe('wilds');
    const v2 = JSON.parse(serializeRecording(makeRecording(finishedGame())));
    v2.formatVersion = 2; delete v2.arena; delete v2.rules;
    const r = parseRecording(JSON.stringify(v2));
    expect(r.arena).toBe('wilds');
    expect(r.rules).toEqual(defaultRules());
  });
  test("v3 recording with arena 'mars' is rejected", () => {
    const r = JSON.parse(serializeRecording(makeRecording(frozenGame())));
    r.arena = 'mars';
    expectImportError(() => parseRecording(JSON.stringify(r)), 'This recording is damaged or incomplete.');
  });
  test('recordings accept new hazards and reject unknown ones', () => {
    const r = JSON.parse(serializeRecording(makeRecording(frozenGame())));
    r.phases[1].hazard = 'blizzard';
    expect(parseRecording(JSON.stringify(r)).phases[1]!.hazard).toBe('blizzard');
    r.phases[1].hazard = 'meteor';
    expect(() => parseRecording(JSON.stringify(r))).toThrow(ImportError);
  });
});
