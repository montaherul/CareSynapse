/** @type {import('tailwindcss').Config} */
export default {
  content: ['./frontend/index.html', './frontend/src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'Noto Sans Bengali', 'sans-serif'] },
      colors: {
        mist: '#f2f7f5',
        ink: '#16342f',
        teal: '#167c72'
      }
    }
  },
  plugins: []
};
