// Tailwind 3 para NativeWind 4. El tema sale de los tokens
// (src/shared/theme/tailwind-theme.ts); Tailwind carga el archivo TypeScript
// con jiti.
const { tailwindTheme } = require('./src/shared/theme/tailwind-theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  // 'class' y no 'media': con 'media' NativeWind lanza una excepción en web
  // («Cannot manually set color scheme»). El esquema lo aplica ThemeProvider
  // con variables, no con variantes dark:.
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: tailwindTheme,
};
