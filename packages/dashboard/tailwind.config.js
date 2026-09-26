/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#172338',
        muted: '#65738a',
        canvas: '#f5f7fb',
        brand: {
          50: '#edf8f5',
          100: '#d8eee8',
          500: '#258b74',
          600: '#1b735f',
          700: '#155c4d',
        },
      },
      boxShadow: {
        panel: '0 18px 50px -36px rgba(23, 35, 56, 0.28)',
      },
    },
  },
  plugins: [],
};
