/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#000000',
        muted: '#66616a',
        canvas: '#faf9fa',
        brand: {
          50: '#fbf0f5',
          100: '#f4dce7',
          500: '#cc4d84',
          600: '#bf3976',
          700: '#98285d',
        },
      },
      boxShadow: {
        panel: '0 18px 50px -36px rgba(0, 0, 0, 0.20)',
      },
    },
  },
  plugins: [],
};
