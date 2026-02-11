/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}', './node_modules/@coinbase/onchainkit/dist/**/*.js'],
  darkMode: ['class'],
  safelist: ['dark'],
  theme: {
    extend: {},
  },
  plugins: [require('@tailwindcss/typography')],
};
