/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070F1B',
          900: '#0A1422',
          800: '#0C1728',
          700: '#112138',
          600: '#172B46',
          500: '#1F3A5C',
          400: '#35557D',
        },
        cream: {
          50: '#FCFBF7',
          100: '#F8F5EE',
          200: '#F1ECE1',
          300: '#E7E0D2',
          400: '#D8CFBD',
        },
        coral: {
          50: '#FDF2F0',
          100: '#FBE4E0',
          200: '#F6C9C2',
          300: '#EFA69C',
          400: '#EA7A6D',
          500: '#E8564B',
          600: '#D2443A',
          700: '#AE352D',
          800: '#8C2C26',
          900: '#742824',
        },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Outfit Variable"', 'Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 12px 32px -18px rgba(16, 24, 40, 0.22)',
        lift: '0 2px 4px rgba(16, 24, 40, 0.05), 0 22px 40px -20px rgba(16, 24, 40, 0.3)',
        glow: '0 0 0 1px rgba(232, 86, 75, 0.28), 0 10px 30px -8px rgba(232, 86, 75, 0.35)',
        sidebar: '18px 0 50px -30px rgba(7, 15, 27, 0.55)',
        sheet: '0 -20px 60px -20px rgba(10, 20, 34, 0.35)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        'typing-dot': {
          '0%, 60%, 100%': { transform: 'translateY(0)', opacity: '0.4' },
          '30%': { transform: 'translateY(-4px)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.25s ease-out both',
        'scale-in': 'scale-in 0.2s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-soft': 'pulse-soft 2.6s ease-in-out infinite',
        'typing-dot': 'typing-dot 1.2s infinite',
      },
    },
  },
  plugins: [],
}
