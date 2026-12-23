/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#1B5E3A',
          dark: '#14472C',
          light: '#2A7A4E',
        },
        cream: {
          DEFAULT: '#F7F3E9',
          deep: '#EFEAD9',
        },
        sage: {
          DEFAULT: '#DCE8D6',
          light: '#EBF2E7',
        },
      },
    },
  },
  plugins: [],
};
