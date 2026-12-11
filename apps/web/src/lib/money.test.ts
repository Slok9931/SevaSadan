import { describe, expect, it } from 'vitest';
import { formatRupees } from './money';

describe('formatRupees', () => {
  it('shows whole rupees without decimals and uses Indian digit grouping', () => {
    expect(formatRupees(50_100)).toBe('₹501');
    expect(formatRupees(1_234_500_00)).toBe('₹12,34,500');
  });

  it('keeps paise when there are any', () => {
    expect(formatRupees(50_150)).toBe('₹501.50');
  });
});
