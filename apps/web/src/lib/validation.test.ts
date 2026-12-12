import { readdirSync, readFileSync } from 'node:fs';
import i18next from 'i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import {
  installValidationMessages,
  KNOWN_VALIDATION_KEYS,
  KNOWN_VALIDATION_MESSAGES,
  localizeValidation,
} from './validation';

const i18n = i18next.createInstance();
await i18n.init({
  lng: 'hi',
  fallbackLng: 'en',
  resources: { en: { translation: en }, hi: { translation: hi } },
  interpolation: { escapeValue: false },
});

afterEach(() => i18n.changeLanguage('hi'));

describe('localizeValidation', () => {
  it('translates the messages written in the shared schemas', async () => {
    expect(localizeValidation('Enter your name', i18n.t)).toBe('नाम लिखें।');
    await i18n.changeLanguage('en');
    expect(localizeValidation('Enter your name', i18n.t)).toBe('Enter the name.');
  });

  it('leaves unknown messages and empty values alone', () => {
    expect(localizeValidation('Something custom', i18n.t)).toBe('Something custom');
    expect(localizeValidation(undefined, i18n.t)).toBeUndefined();
  });

  it('has a translation in both languages for every known message', () => {
    const lookup = (tree: unknown, path: string) =>
      path
        .split('.')
        .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], tree);
    for (const key of KNOWN_VALIDATION_KEYS) {
      expect(lookup(en, key), `en ${key}`).toEqual(expect.any(String));
      expect(lookup(hi, key), `hi ${key}`).toEqual(expect.any(String));
    }
  });

  it('covers every message the shared schemas can produce', () => {
    const folder = new URL('../../../../packages/shared/src/schemas/', import.meta.url);
    const found = new Set<string>();
    for (const file of readdirSync(folder).filter(
      (name) => name.endsWith('.ts') && !name.includes('.test.'),
    )) {
      const source = readFileSync(new URL(file, folder), 'utf8');
      for (const match of source.matchAll(
        /(?:message:\s*|\.(?:min|max|int|regex)\([^'\n]*?,\s*)'([^']+)'/g,
      )) {
        found.add(match[1]!);
      }
    }
    const missing = [...found].filter(
      (message) =>
        !KNOWN_VALIDATION_MESSAGES.includes(message) && message !== 'Missing Google credential',
    );
    expect(missing).toEqual([]);
  });
});

describe('built-in Zod messages', () => {
  it('follow the page language', async () => {
    installValidationMessages(i18n.t);
    const schema = z.object({ name: z.string().min(1), email: z.email(), age: z.number().min(18) });
    const result = schema.safeParse({ name: '', email: 'nope', age: 3 });
    const messages = result.success ? [] : result.error.issues.map((issue) => issue.message);
    expect(messages).toEqual([
      'कृपया यह जानकारी भरें।',
      'सही ईमेल पता लिखें।',
      '18 या उससे अधिक संख्या लिखें।',
    ]);

    await i18n.changeLanguage('en');
    const english = schema.safeParse({ name: '', email: 'nope', age: 3 });
    expect(english.success ? [] : english.error.issues.map((issue) => issue.message)[0]).toBe(
      'Please fill in this field.',
    );
  });
});
