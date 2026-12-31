/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // Tailwind's own sizes, with one for the top menu: `menu` is where the whole menu fits on one line instead of
    // behind the phone button.
    screens: { sm: '640px', md: '768px', lg: '1024px', menu: '1160px', xl: '1280px', '2xl': '1536px' },
    extend: {
      fontSize: {
        button: ['var(--button-font-size)', { lineHeight: '1.4' }],
      },
      boxShadow: {
        // Orange button depth: solid dark orange edge (style guide: #D46A20 for button depth)
        'button-depth': '0 4px 0 var(--primary-orange-dark)',
      },
      animation: {
        'fade-in': 'fade-in 0.3s ease-out',
        'marquee': 'marquee 35s linear infinite',
        'marquee-reverse': 'marquee-reverse 35s linear infinite',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
        },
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
