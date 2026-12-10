import type { Config } from 'tailwindcss';

// Every value here points at a CSS variable defined in src/styles/theme.css.
const color = (name: string) => `rgb(var(--color-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: color('background'),
        foreground: color('foreground'),
        primary: {
          DEFAULT: color('primary'),
          hover: color('primary-hover'),
          foreground: color('primary-foreground'),
        },
        surface: color('surface'),
        'muted-foreground': color('muted-foreground'),
        border: color('border'),
        ring: color('ring'),
        band: { DEFAULT: color('band'), foreground: color('band-foreground') },
        footer: { DEFAULT: color('footer'), foreground: color('footer-foreground') },
        success: color('success'),
        danger: color('danger'),
      },
      fontFamily: { display: ['var(--font-display)'], body: ['var(--font-body)'] },
      borderRadius: { sm: 'var(--radius-sm)', md: 'var(--radius-md)', lg: 'var(--radius-lg)' },
      boxShadow: { soft: 'var(--shadow-soft)' },
      maxWidth: { container: 'var(--container-max)' },
      height: { header: 'var(--header-height)' },
      transitionDuration: { DEFAULT: 'var(--duration-fast)' },
    },
  },
} satisfies Config;
