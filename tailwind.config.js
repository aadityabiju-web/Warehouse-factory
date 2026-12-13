/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eefaf3',
          100: '#d5f2e1',
          600: '#02682F',
          700: '#025225',
          800: '#013f1c'
        }
      }
    }
  },
  plugins: []
};
