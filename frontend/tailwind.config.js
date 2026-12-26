/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        cream: '#FBF9F4',
        'forest-green': '#1A4331',
        'forest-green-dark': '#143627',
        'card-bg': '#D8E5CE',
        'card-hills': '#255740',
        'card-light-hills': '#507E5D',
        'lime-sun': '#BFE754',
        'brand-primary': '#161917',
        'brand-secondary': '#666C66',
        'brand-border': '#E3E0D8',
      },
    },
  },
  plugins: [],
};
