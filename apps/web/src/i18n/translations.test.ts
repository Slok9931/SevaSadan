import { describe, expect, it } from 'vitest';
import en from './en.json';
import hi from './hi.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((flat, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string'
      ? { ...flat, [path]: value }
      : { ...flat, ...flatten(value, path) };
  }, {});
}

const english = flatten(en);
const hindi = flatten(hi);

describe('translations', () => {
  it('has the same keys in English and Hindi', () => {
    expect(Object.keys(hindi).sort()).toEqual(Object.keys(english).sort());
  });

  it('has no empty text', () => {
    for (const text of [...Object.values(english), ...Object.values(hindi)]) {
      expect(text.trim()).not.toBe('');
    }
  });

  it('writes Hindi text in Devanagari', () => {
    const devanagari = /[\u0900-\u097F]/;
    const latinOnlyAllowed = new Set(['language.en', 'language.hi']);
    for (const [key, text] of Object.entries(hindi)) {
      if (!latinOnlyAllowed.has(key)) expect(text, key).toMatch(devanagari);
    }
  });
});
