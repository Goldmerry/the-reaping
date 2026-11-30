import type { Gender } from './types';

export interface TextSubject { names: string[]; gender: Gender | null; firstWeapon: string | null }

export function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function capitalizeFirst(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

type PronounKey = 'they' | 'them' | 'their' | 'theirs' | 'themself';
const PRONOUN_KEYS: PronounKey[] = ['they', 'them', 'their', 'theirs', 'themself'];
const PRONOUNS: Record<Gender | 'group', Record<PronounKey, string>> = {
  male: { they: 'he', them: 'him', their: 'his', theirs: 'his', themself: 'himself' },
  female: { they: 'she', them: 'her', their: 'her', theirs: 'hers', themself: 'herself' },
  nonbinary: { they: 'they', them: 'them', their: 'their', theirs: 'theirs', themself: 'themself' },
  group: { they: 'they', them: 'them', their: 'their', theirs: 'theirs', themself: 'themselves' },
};

const isGroup = (s: TextSubject) => s.names.length > 1;
const pronounPlural = (s: TextSubject) => isGroup(s) || s.gender === 'nonbinary';

function subject(subjects: Record<string, TextSubject>, key: string, token: string): TextSubject {
  const s = subjects[key];
  if (!s) throw new Error(`Unknown subject in {${token}}`);
  return s;
}

function resolve(token: string, subjects: Record<string, TextSubject>, vars: Record<string, string>): string {
  // Verb agreement: {X|sing|plur} agrees with the pronoun, {X#sing|plur} with the name.
  const agree = /^([A-Z])([|#])([^|]*)\|([^|]*)$/.exec(token);
  if (agree) {
    const s = subject(subjects, agree[1] as string, token);
    const plural = agree[2] === '|' ? pronounPlural(s) : isGroup(s);
    return (plural ? agree[4] : agree[3]) as string;
  }
  const dotted = /^([A-Z])(?:\.([A-Za-z]+))?$/.exec(token);
  if (dotted) {
    const s = subject(subjects, dotted[1] as string, token);
    const prop = dotted[2];
    if (prop === undefined) return nameList(s.names);
    if (prop === 'weapon') {
      if (!s.firstWeapon) throw new Error(`{${token}}: subject has no weapon`);
      return s.firstWeapon;
    }
    const lower = prop.toLowerCase() as PronounKey;
    if (!PRONOUN_KEYS.includes(lower) || (prop !== lower && prop !== capitalizeFirst(lower))) {
      throw new Error(`Unknown placeholder {${token}}`);
    }
    const word = PRONOUNS[isGroup(s) ? 'group' : (s.gender ?? 'group')][lower];
    return prop === lower ? word : capitalizeFirst(word);
  }
  if (/^[a-z][A-Za-z]*$/.test(token)) {
    const v = vars[token];
    if (v === undefined) throw new Error(`Missing variable {${token}}`);
    return v;
  }
  throw new Error(`Unknown placeholder {${token}}`);
}

/** Renders an event template. Throws on any unresolved placeholder. */
export function render(template: string, subjects: Record<string, TextSubject>, vars: Record<string, string>): string {
  const out = template.replace(/\{([^}]+)\}/g, (_m, token: string) => resolve(token, subjects, vars));
  return capitalizeFirst(out);
}
