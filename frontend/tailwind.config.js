/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Prompt', 'Sarabun', 'system-ui', 'sans-serif'],
        serif: ['Playfair Display', 'Prompt', 'serif'],
      },
      colors: {
        obsidian: {
          950: '#0C0A09',
          900: '#161311',
          850: '#1E1A17',
          800: '#292420',
          border: '#332C27',
        },
        saffron: {
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
        },
      },
    },
  },
  plugins: [],
};
