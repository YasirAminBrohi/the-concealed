/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'unseen-bg': '#101114',
        'unseen-surface': '#1a1c20',
        'unseen-card': '#25272b',
        'unseen-border': '#33363d',
        'unseen-amber': '#d5a45b',
        'unseen-amber-hover': '#b88942',
        'unseen-text': '#f2efe8',
        'unseen-muted': '#9c9b98',
        'unseen-red': '#a94e4e',
        'unseen-green': '#78a88f',
      },
      fontFamily: {
        'serif': ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
        'sans': ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        'mono': ['SF Mono', 'Courier New', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out both',
        'scale-up': 'scaleUp 0.25s ease-out both',
        'slide-up': 'slideUp 0.35s ease-out both',
        'pulse-amber': 'pulseAmber 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          'from': { opacity: '0' },
          'to': { opacity: '1' },
        },
        scaleUp: {
          'from': { opacity: '0', transform: 'scale(0.95)' },
          'to': { opacity: '1', transform: 'scale(1)' },
        },
        slideUp: {
          'from': { opacity: '0', transform: 'translateY(12px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseAmber: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(213, 164, 91, 0.4)' },
          '50%': { boxShadow: '0 0 0 8px rgba(213, 164, 91, 0)' },
        },
      },
    },
  },
  plugins: [],
}
