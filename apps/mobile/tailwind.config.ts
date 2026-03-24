import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#E6F7EA',
          100: '#C3EBC9',
          200: '#8FD99B',
          300: '#5EC76E',
          400: '#40C057',
          500: '#2B8A3E',
          600: '#237032',
          700: '#1B5E20',
          800: '#134016',
          900: '#0B260D',
          DEFAULT: '#2B8A3E',
        },
        surface: {
          DEFAULT: '#F9FAFB',
          dark: '#1E293B',
        },
        'surface-hover': {
          DEFAULT: '#F3F4F6',
          dark: '#334155',
        },
        success: '#10B981',
        warning: '#F59E0B',
        destructive: '#DC2626',
        'price-down': '#059669',
        'price-up': '#DC2626',
      },
      fontSize: {
        price: ['20px', { lineHeight: '26px', fontWeight: '700' }],
        'price-sm': ['16px', { lineHeight: '22px', fontWeight: '700' }],
      },
      borderRadius: {
        'sm-custom': '6px',
      },
    },
  },
  plugins: [],
} satisfies Config;
