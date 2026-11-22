import { contrastRatio } from './contrast';
import { themeVars } from './theme-vars';
import {
  colorNames,
  palettes,
  spacing,
  touchTarget,
  type ColorName,
  type ColorScheme,
} from './tokens';

const schemes: ColorScheme[] = ['light', 'dark'];

// Pares de texto y fondo que la interfaz usa: deben cumplir 4,5:1 (WCAG 2.2 AA,
// CLAUDE.md). Si se cambia la paleta y un par baja, este test lo detecta.
const textPairs: [text: ColorName, background: ColorName][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text-muted', 'background'],
  ['text-muted', 'surface'],
  ['on-brand', 'brand'],
  ['on-accent', 'accent'],
  ['danger', 'background'],
];

describe.each(schemes)('paleta %s', (scheme) => {
  const palette = palettes[scheme];

  it.each(textPairs)(
    '%s sobre %s tiene contraste de 4,5:1 o más',
    (text, background) => {
      expect(
        contrastRatio(palette[text], palette[background]),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('define una variable CSS para cada color', () => {
    const vars = themeVars(scheme);
    for (const name of colorNames) {
      expect(vars[`--color-${name}`]).toBe(palette[name]);
    }
  });
});

describe('escalas', () => {
  it('el espaciado sigue la escala de 4 puntos', () => {
    for (const value of Object.values(spacing)) {
      expect(value % 4).toBe(0);
    }
  });

  it('el objetivo táctil mínimo es de 44 puntos', () => {
    expect(touchTarget).toBeGreaterThanOrEqual(44);
  });
});
