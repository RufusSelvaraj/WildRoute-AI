/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f1f6f2',
          100: '#dfeae2',
          200: '#bfd5c5',
          300: '#93b69c',
          400: '#5f9270',
          500: '#3e7653',
          600: '#2e5e42',
          700: '#254c36',
          800: '#1f3d2c',
          900: '#142a1e',
          950: '#0c1a12',
        },
        sand: { 50: '#fbfaf6', 100: '#f5f2e9', 200: '#ebe5d3', 300: '#d9d0b6' },
        amberx: { 400: '#f0b93a', 500: '#e0a526', 600: '#c28a14' },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(20,42,30,.06), 0 8px 24px -12px rgba(20,42,30,.18)',
      },
      keyframes: {
        softpulse: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.72 } },
        rise: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { softpulse: 'softpulse 1.1s ease-in-out infinite', rise: 'rise .35s ease-out both' },
    },
  },
  plugins: [],
};
