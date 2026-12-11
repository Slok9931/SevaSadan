import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

describe('theme.css', () => {
  it('keeps the hex colour used by the payment window in step with the brand colour', () => {
    const rgb = /--color-maroon-800:\s*(\d+) (\d+) (\d+);/.exec(css);
    const hex = /--theme-color-hex:\s*(#[0-9a-fA-F]{6});/.exec(css);
    expect(rgb).not.toBeNull();
    expect(hex).not.toBeNull();
    const fromRgb = `#${rgb!
      .slice(1, 4)
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')}`;
    expect(hex![1]!.toLowerCase()).toBe(fromRgb);
  });
});
