/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Prompt', 'Sarabun', 'system-ui', 'sans-serif'],
      },
      colors: {
        arena: {
          bg: '#090D16',
          card: '#121929',
          elevated: '#182236',
          border: '#23304A',
        },
        tier: {
          s: '#FF2E54',
          a: '#FF8A00',
          b: '#10B981',
          c: '#0EA5E9',
          d: '#8B5CF6',
        },
      },
    },
  },
  plugins: [],
};
