const tok = name => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    typography: require('./typography'),
    extend: {
      fontFamily: {
        jua: ['var(--font-jua)', 'system-ui', 'sans-serif'],
        gaegu: ['var(--font-gaegu)', 'cursive'],
        body: ['var(--font-gowun)', 'system-ui', 'sans-serif'],
        bubble: ['var(--font-bubbles)', 'var(--font-jua)', 'sans-serif'],
        sans: ['var(--font-gowun)', '"Pretendard Variable"', 'system-ui', 'sans-serif'],
      },
      colors: {
        gray: {
          50: '#F9FAFB',
          100: '#F3F4F6',
          200: '#E5E7EB',
          300: '#D1D5DB',
          400: '#9CA3AF',
          500: '#6B7280',
          700: '#374151',
          800: '#1F2A37',
          900: '#111928',
        },
        // loupe 토큰 (app/styles/globals.css :root와 같은 이름). text-ink/60 같은 투명도도 쓸 수 있게 color-mix로 감싼다
        paper: tok('paper'),
        sheet: tok('sheet'),
        ink: { DEFAULT: tok('ink'), soft: tok('ink-soft') },
        pink: { DEFAULT: tok('pink'), deep: tok('pink-deep'), felt: tok('pink-felt'), soft: tok('pink-soft') },
        sky: { DEFAULT: tok('sky'), deep: tok('sky-deep'), soft: tok('sky-soft') },
        lemon: { DEFAULT: tok('lemon'), deep: tok('lemon-deep') },
        lime: { soft: tok('lime-soft'), ink: tok('lime-ink') },
        felt: tok('felt-brown'),
        // shadcn/ui 토큰 (app/styles/globals.css의 CSS 변수). 기존 primary 단계(50~700)는 그대로 둔다
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          50: '#EBF5FF',
          100: '#E1EFFE',
          200: '#C3DDFD',
          300: '#A4CAFE',
          600: '#1C64F2',
          700: '#1A56DB',
        },
        blue: {
          500: '#E1EFFE',
        },
        green: {
          50: '#F3FAF7',
          100: '#DEF7EC',
          800: '#03543F',

        },
        yellow: {
          100: '#FDF6B2',
          800: '#723B13',
        },
        purple: {
          50: '#F6F5FF',
        },
        indigo: {
          25: '#F5F8FF',
          100: '#E0EAFF',
          600: '#444CE7',
        },
      },
      screens: {
        mobile: '100px',
        // => @media (min-width: 100px) { ... }
        tablet: '640px', // 391
        // => @media (min-width: 600px) { ... }
        pc: '769px',
        // => @media (min-width: 769px) { ... }
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}
