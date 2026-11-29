/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Approved brand palette
        brand: {
          DEFAULT: '#4BB6AD',
          50: '#142624',
          100: '#1A3533',
          200: '#275451',
          500: '#63C4BB',
          600: '#4BB6AD',
          700: '#91D9D2',
          800: '#B7E7E2',
        },
        accent: {
          DEFAULT: '#E0A84B', // Amber - always pair with dark text
          50: '#302717',
          100: '#45371B',
          400: '#E6B867',
          800: '#F4CD80',
        },
        surface: '#0E1314',
        ink: {
          DEFAULT: '#E8EEEE',
          muted: '#A8B7B8',
        },
        line: '#2A3738',
        success: '#55BD7B',
        warning: '#E0A84B',
        danger: '#EE7676',
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'Manrope', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.22), 0 1px 1px rgba(0,0,0,0.18)',
        pop: '0 16px 40px -12px rgba(0,0,0,0.58)',
      },
      keyframes: {
        sheet: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        sheet: 'sheet 160ms ease-out',
      },
    },
  },
  plugins: [],
};
