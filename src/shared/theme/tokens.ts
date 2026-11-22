// Tokens de diseño de Vitivo (docs/DISENO.md). Única fuente de colores,
// espaciado, radios y tamaños de letra: Tailwind (tailwind.config.ts) los lee
// de aquí, así que ningún componente usa valores sueltos.
//
// TypeScript puro, sin React ni React Native, para que la configuración de
// Tailwind pueda importarlo.
//
// PROVISIONAL: la paleta y la tipografía están «por definir» en
// docs/DISENO.md hasta que el usuario las cierre. Estos valores cumplen los
// requisitos (marca, acento, neutros, estados, claro y oscuro, contraste
// 4,5:1 del texto) y se cambian solo aquí.

/** Color como canales RGB separados por espacios ("79 70 229"), para poder usar opacidad en Tailwind. */
export type RgbChannels = `${number} ${number} ${number}`;

export const colorNames = [
  'background',
  'surface',
  'border',
  'text',
  'text-muted',
  'brand',
  'on-brand',
  'accent',
  'on-accent',
  'danger',
  'status-owned',
  'status-missing',
  'status-duplicate',
] as const;

export type ColorName = (typeof colorNames)[number];
export type ColorScheme = 'light' | 'dark';
export type Palette = Record<ColorName, RgbChannels>;

export const palettes = {
  light: {
    background: '255 255 255',
    surface: '244 244 245',
    border: '212 212 216',
    text: '24 24 27',
    'text-muted': '82 82 91',
    brand: '79 70 229',
    'on-brand': '255 255 255',
    accent: '245 158 11',
    'on-accent': '24 24 27',
    danger: '185 28 28',
    // Estados de un ítem. Siempre van con icono, nunca solo con color.
    'status-owned': '22 163 74',
    'status-missing': '161 161 170',
    'status-duplicate': '147 51 234',
  },
  dark: {
    background: '9 9 11',
    surface: '24 24 27',
    border: '63 63 70',
    text: '244 244 245',
    'text-muted': '161 161 170',
    brand: '129 140 248',
    'on-brand': '9 9 11',
    accent: '251 191 36',
    'on-accent': '9 9 11',
    danger: '248 113 113',
    'status-owned': '74 222 128',
    'status-missing': '82 82 91',
    'status-duplicate': '192 132 252',
  },
} as const satisfies Record<ColorScheme, Palette>;

/** Escala de 4 puntos (docs/DISENO.md). La clave es el nombre de la clase: p-4 = 16. */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

/** Objetivo táctil mínimo en puntos (WCAG 2.2 y docs/DISENO.md). */
export const touchTarget = 44;

export const radius = {
  none: 0,
  field: 8,
  card: 12,
  full: 9999,
} as const;

/** Tamaños de letra en puntos. Text respeta el tamaño de letra del sistema (allowFontScaling). */
export const fontSize = {
  caption: 12,
  small: 14,
  body: 16,
  lead: 18,
  title: 22,
  headline: 28,
  display: 34,
} as const;
