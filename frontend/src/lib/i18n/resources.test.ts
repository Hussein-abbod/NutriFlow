import { describe, expect, it } from 'vitest';
import { ar, en, NAMESPACES } from './resources';

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

type Tree = { readonly [key: string]: string | Tree };

/** "a.b.c" → text, for every leaf of a translation file. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const leaves = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') leaves.set(path, value);
    else for (const [leaf, text] of flatten(value, path)) leaves.set(leaf, text);
  }
  return leaves;
}

/** Plural forms differ by language (English: one/other, Arabic: zero…other), so compare the base key. */
const baseKeys = (leaves: Map<string, string>) =>
  [...new Set([...leaves.keys()].map((key) => key.replace(PLURAL_SUFFIX, '')))].sort();

const variables = (text: string) =>
  [...text.matchAll(/{{\s*(\w+)/g)].map((match) => match[1]).sort();

describe.each(NAMESPACES)('the %s translations', (namespace) => {
  const english = flatten(en[namespace]);
  const arabic = flatten(ar[namespace]);

  it('have an Arabic text for every English key, and nothing extra', () => {
    expect(baseKeys(arabic)).toEqual(baseKeys(english));
  });

  it('use the same {{variables}} in both languages', () => {
    for (const [key, text] of arabic) {
      const englishText =
        english.get(key) ?? english.get(key.replace(PLURAL_SUFFIX, '_other')) ?? '';
      // A plural form may leave the number out ("لا عناصر", "عنصران"); it never adds a new one.
      const expected = PLURAL_SUFFIX.test(key)
        ? variables(text).filter((name) => variables(englishText).includes(name))
        : variables(englishText);
      expect({ key, variables: variables(text) }).toEqual({ key, variables: expected });
    }
  });

  it('leave no text empty', () => {
    for (const [key, text] of [...english, ...arabic])
      expect({ key, text }).not.toEqual({ key, text: '' });
  });
});
