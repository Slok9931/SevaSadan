import { describe, expect, it } from 'vitest';
import { isValidVerhoeff, verhoeffCheckDigit } from './verhoeff';

describe('verhoeff', () => {
  it('matches the published reference example (236 -> check digit 3)', () => {
    expect(verhoeffCheckDigit('236')).toBe(3);
    expect(isValidVerhoeff('2363')).toBe(true);
  });

  it('detects a single wrong digit and a swapped pair', () => {
    expect(isValidVerhoeff('2364')).toBe(false);
    expect(isValidVerhoeff('2633')).toBe(false);
  });

  it('round-trips for generated numbers', () => {
    const base = '23456789012';
    expect(isValidVerhoeff(`${base}${verhoeffCheckDigit(base)}`)).toBe(true);
  });

  it('rejects non-digit input', () => {
    expect(isValidVerhoeff('23a3')).toBe(false);
    expect(isValidVerhoeff('')).toBe(false);
  });
});
