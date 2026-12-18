import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './providers/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary, #2563eb)',
        },
        accent: {
          DEFAULT: 'var(--color-accent, #059669)',
        },
      },
      fontFamily: {
        brand: ['var(--font-family, Inter, sans-serif)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
