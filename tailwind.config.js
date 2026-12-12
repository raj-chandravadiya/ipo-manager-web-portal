/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f0fdf6',
          100: '#e8f5ee',
          200: '#cbe7d9',
          300: '#9ecfbb',
          400: '#6bb198',
          500: '#439379',
          600: '#2b7760',
          700: '#1e5f4d',
          800: '#0e4b3e',
          900: '#0a3a30',
          950: '#06261f',
        },
        surface: {
          DEFAULT: '#ffffff',
          ground: '#f8faf9',
          subtle: '#f3f4f6',
          border: '#e5e7eb',
          'border-subtle': '#f0f2f1',
        }
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}
