/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#04070d',
          900: '#070c17',
          850: '#0b1222',
          800: '#111a30',
        },
        accent: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          cyan: '#22d3ee',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        'glow-emerald': '0 0 36px rgba(16, 185, 129, 0.22)',
        'glow-cyan': '0 0 36px rgba(34, 211, 238, 0.16)',
      },
    },
  },
  plugins: [],
};
