import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: '#1a1209',
        'parchment-light': '#2a1f10',
        'parchment-mid': '#352a18',
        liberal: {
          DEFAULT: '#1a3a6b',
          light: '#2d5fa8',
          bright: '#3b82f6',
        },
        fascist: {
          DEFAULT: '#6b1a1a',
          light: '#a82d2d',
          bright: '#ef4444',
        },
        gold: '#d4a843',
        'gold-light': '#f0c860',
        cream: '#f5e6c8',
        'cream-dark': '#c8b08a',
      },
      fontFamily: {
        cinzel: ['Cinzel', 'serif'],
        body: ['EB Garamond', 'Georgia', 'serif'],
      },
      animation: {
        'card-flip': 'cardFlip 0.6s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'fade-in': 'fadeIn 0.3s ease-in',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'typing': 'typing 1s steps(3) infinite',
      },
      keyframes: {
        cardFlip: {
          '0%': { transform: 'rotateY(0deg)' },
          '50%': { transform: 'rotateY(90deg)' },
          '100%': { transform: 'rotateY(0deg)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 10px rgba(212, 168, 67, 0.3)' },
          '50%': { boxShadow: '0 0 25px rgba(212, 168, 67, 0.7)' },
        },
        typing: {
          '0%': { content: "'●'" },
          '33%': { content: "'●●'" },
          '66%': { content: "'●●●'" },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
