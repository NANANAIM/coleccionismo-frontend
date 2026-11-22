import { colorNames, palettes, type ColorScheme } from './tokens';

/** Nombre de la variable CSS de un color: brand → --color-brand. */
export function colorVar(name: string): `--color-${string}` {
  return `--color-${name}`;
}

/** Variables CSS con la paleta de un esquema, para aplicarlas con vars() de NativeWind. */
export function themeVars(scheme: ColorScheme): Record<string, string> {
  const palette = palettes[scheme];
  return Object.fromEntries(
    colorNames.map((name) => [colorVar(name), palette[name]]),
  );
}

/** Color utilizable fuera de Tailwind (navegación, barra de estado): "79 70 229" → "rgb(79, 70, 229)". */
export function rgb(channels: string): string {
  return `rgb(${channels.split(' ').join(', ')})`;
}
