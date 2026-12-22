module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'], presets: [require('nativewind/preset')], darkMode: 'class',
  theme: { extend: {
    colors: { background: 'rgb(var(--background) / <alpha-value>)', surface: 'rgb(var(--surface) / <alpha-value>)', border: 'rgb(var(--border) / <alpha-value>)', foreground: 'rgb(var(--foreground) / <alpha-value>)', muted: 'rgb(var(--muted) / <alpha-value>)', primary: '#14B8A6', accent: '#F97316', success: '#4ADE80', danger: '#FB7185', ink: '#061C1A', white: '#FFFFFF' },
    fontFamily: { heading: ['Poppins_600SemiBold'], body: ['Inter_400Regular'], medium: ['Inter_600SemiBold'] },
    fontSize: { display: [28, 32], title: [20, 24], body: [15, 22], caption: [12, 16] }, borderRadius: { card: 20, button: 14 }
  } }, plugins: []
};
