/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontSize: {
        button: ['var(--button-font-size)', { lineHeight: '1.4' }],
      },
      boxShadow: {
        // Orange button depth: solid dark orange edge (style guide: #D46A20 for button depth)
        'button-depth': '0 4px 0 var(--primary-orange-dark)',
      },
      animation: {
        'marquee': 'marquee 35s linear infinite',
        'marquee-reverse': 'marquee-reverse 35s linear infinite',
      },
      keyframes: {
        'marquee': {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(-100%)' },
        },
        'marquee-reverse': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      fontFamily: {
        sans: ['var(--font-body)'],
        display: ['var(--font-heading)'],
        rammetto: ['var(--font-title)'],
      },
    },
  },
  plugins: [],
}
