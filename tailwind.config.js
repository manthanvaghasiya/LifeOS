/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./index.html"
  ],
  theme: {
    extend: {
      colors: {
        // Semantic design-system tokens backed by CSS custom properties
        canvas: "var(--bg-primary)",
        subtle: "var(--bg-secondary)",
        surface: "var(--bg-surface)",
        ink: "var(--text-primary)",
        muted: "var(--text-secondary)",
        line: "var(--border-color)",
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          soft: "var(--accent-soft)",
        },
        success: {
          DEFAULT: "var(--success)",
          soft: "var(--success-soft)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          soft: "var(--warning-soft)",
        },
        danger: {
          DEFAULT: "var(--danger)",
          soft: "var(--danger-soft)",
        },
        // Soft Indigo Bento tokens
        bento: {
          canvas: "var(--bento-canvas)",
          card: "var(--bento-card)",
          tint: "var(--bento-tint)",
          indigo: "var(--bento-indigo)",
          "indigo-hover": "var(--bento-indigo-hover)",
          dark: "var(--bento-dark)",
          mint: "var(--bento-mint)",
          rose: "var(--bento-rose)",
        },
        // Legacy aliases kept for full compatibility with existing modules
        background: "var(--bg-primary)",
        primary: "var(--accent)",
        "primary-hover": "var(--accent-hover)",
        secondary: "var(--text-primary)",
        "text-main": "var(--text-primary)",
        "text-body": "var(--text-primary)",
        "text-muted": "var(--text-secondary)",
        error: "var(--danger)",
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        control: '9px',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(16, 20, 29, 0.04)',
        card: '0 1px 3px 0 rgba(16, 20, 29, 0.05), 0 1px 2px -1px rgba(16, 20, 29, 0.03)',
        popover: '0 10px 30px -10px rgba(16, 20, 29, 0.16), 0 4px 10px -4px rgba(16, 20, 29, 0.08)',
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
