/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/tools/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {},
  },
  darkMode: "class", // karena kita toggle dark mode via class
  plugins: [],
};