/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sand: {
          50: '#f8f5ee',
          100: '#f1ead9',
          200: '#e6d8b4'
        },
        ink: {
          700: '#25313b',
          800: '#1a242d',
          900: '#11181f'
        },
        ember: '#cf5c36',
        moss: '#3f6c51',
        gold: '#d8a31a'
      },
      boxShadow: {
        card: '0 18px 45px rgba(17, 24, 31, 0.08)'
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'ui-sans-serif', 'system-ui']
      }
    }
  },
  plugins: []
};
