/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { round: ['"M PLUS Rounded 1c"', '"Hiragino Maru Gothic ProN"', '"Hiragino Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        sun: '#FFC93C', cream: '#FFF6DF', ink: '#24325F', sky: '#3D8BFF',
        tomato: '#FF5E4D', mint: '#22C3A6', grape: '#8B6CFF', fox: '#FF8A3D',
      },
      boxShadow: { pop: '0 6px 0 rgba(36,50,95,.18)', popsm: '0 4px 0 rgba(36,50,95,.18)' },
    },
  },
  plugins: [],
}
