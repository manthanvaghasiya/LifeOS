/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
    './index.html',
  ],
  theme: {
    extend: {
      colors: {
        // V3 "Precision Calm" semantic tokens
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        line: 'var(--border-subtle)',
        ink: {
          DEFAULT: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        muted: 'var(--text-secondary)',
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
        },
        positive: {
          DEFAULT: 'var(--positive)',
          soft: 'var(--positive-soft)',
        },
        negative: {
          DEFAULT: 'var(--negative)',
          soft: 'var(--negative-soft)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          soft: 'var(--warning-soft)',
        },
        // Semantic aliases for existing components
        success: {
          DEFAULT: 'var(--positive)',
          soft: 'var(--positive-soft)',
        },
        danger: {
          DEFAULT: 'var(--negative)',
          soft: 'var(--negative-soft)',
        },
        // Desktop Bento shell aliases
        bento: {
          canvas: 'var(--bg-canvas)',
          card: 'var(--bg-surface)',
          tint: 'var(--bg-subtle)',
          indigo: 'var(--accent)',
          'indigo-hover': 'var(--accent-hover)',
          dark: 'var(--bento-dark)',
          mint: 'var(--bento-mint)',
          rose: 'var(--bento-rose)',
        },
        // Flutter Mobile-Only tokens (< 768px)
        m: {
          indigo: '#5B67F1',
          'indigo-end': '#7579F7',
          navy: 'var(--m-navy, #1A2138)',
          'navy-2': 'var(--m-navy-2, #252E4A)',
          muted: 'var(--m-muted, #8E95A9)',
        },
        // Legacy aliases kept for full compatibility
        background: 'var(--bg-canvas)',
        primary: 'var(--accent)',
        'primary-hover': 'var(--accent-hover)',
        secondary: 'var(--text-primary)',
        'text-main': 'var(--text-primary)',
        'text-body': 'var(--text-primary)',
        'text-muted': 'var(--text-secondary)',
        error: 'var(--negative)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      opacity: {
        4: '0.04',
        6: '0.06',
        8: '0.08',
        12: '0.12',
        14: '0.14',
        16: '0.16',
        18: '0.18',
        22: '0.22',
        28: '0.28',
        32: '0.32',
        38: '0.38',
        42: '0.42',
        62: '0.62',
        68: '0.68',
        72: '0.72',
        78: '0.78',
        82: '0.82',
        84: '0.84',
        86: '0.86',
        88: '0.88',
        92: '0.92',
        96: '0.96',
        98: '0.98',
      },
      borderRadius: {
        card: '16px',
        control: '10px',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 1px 2px -1px rgba(15, 23, 42, 0.02)',
        bento: '0 10px 32px -6px rgba(20, 21, 34, 0.048), 0 2px 8px -2px rgba(20, 21, 34, 0.025)',
        'bento-hover': '0 18px 40px -10px rgba(37, 99, 235, 0.12), 0 4px 12px -4px rgba(20, 21, 34, 0.05)',
        elevated: '0 8px 24px -6px rgba(15, 23, 42, 0.08), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
        popover: '0 14px 36px -10px rgba(15, 23, 42, 0.18), 0 4px 12px -4px rgba(15, 23, 42, 0.08)',
        'm-card': '0 10px 28px -8px rgba(26, 33, 56, 0.07)',
        'm-fab': '0 10px 24px -4px rgba(91, 103, 241, 0.48)',
        'm-bar': '0 -8px 28px -6px rgba(26, 33, 56, 0.08)',
      },
      animation: {
        'fade-in': 'fadeIn 0.18s ease-out forwards',
        'fade-in-up': 'fadeInUp 0.22s ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
