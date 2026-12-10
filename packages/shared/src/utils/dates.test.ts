import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  eachNight,
  financialYear,
  isValidDateString,
  todayInIndia,
} from './dates';

describe('dates', () => {
  it('validates calendar dates', () => {
    expect(isValidDateString('2026-12-10')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('10-12-2026')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
  });

  it('reads the date in India, not UTC', () => {
    // 20:00 UTC on 9 Dec is already 1:30 on 10 Dec in India.
    expect(todayInIndia(new Date('2026-12-09T20:00:00Z'))).toBe('2026-12-10');
    expect(todayInIndia(new Date('2026-12-09T18:00:00Z'))).toBe('2026-12-09');
  });

  it('adds days across month and year ends and leap years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts nights', () => {
    expect(daysBetween('2026-12-10', '2026-12-13')).toBe(3);
    expect(daysBetween('2026-12-13', '2026-12-10')).toBe(-3);
  });

  it('lists each night excluding the departure date', () => {
    expect(eachNight('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
    expect(eachNight('2026-12-10', '2026-12-10')).toEqual([]);
  });

  it('finds the financial year', () => {
    expect(financialYear('2026-03-31')).toBe('2025-26');
    expect(financialYear('2026-04-01')).toBe('2026-27');
    expect(financialYear('2099-12-31')).toBe('2099-00');
  });
});
