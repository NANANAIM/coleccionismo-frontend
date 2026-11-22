import { colorVar } from './theme-vars';
import { colorNames, fontSize, radius, spacing, touchTarget } from './tokens';

function px(scale: Record<string, number>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(scale).map(([key, value]) => [key, `${value}px`]),
  );
}

/**
 * Tema de Tailwind a partir de los tokens. Las escalas reemplazan a las de
 * Tailwind (no las extienden): solo existen las clases de docs/DISENO.md. Los
 * colores leen las variables CSS que pone ThemeProvider según el esquema.
 */
export const tailwindTheme = {
  colors: {
    transparent: 'transparent',
    ...Object.fromEntries(
      colorNames.map((name) => [
        name,
        `rgb(var(${colorVar(name)}) / <alpha-value>)`,
      ]),
    ),
  },
  spacing: px(spacing),
  borderRadius: px(radius),
  fontSize: px(fontSize),
  extend: {
    minHeight: { touch: `${touchTarget}px` },
    minWidth: { touch: `${touchTarget}px` },
  },
};
