import { tailwindTheme } from './tailwind-theme';
import { colorNames, fontSize, radius, spacing, touchTarget } from './tokens';

describe('tailwindTheme', () => {
  it('cada color de los tokens lee su variable CSS y admite opacidad', () => {
    for (const name of colorNames) {
      expect(tailwindTheme.colors[name]).toBe(
        `rgb(var(--color-${name}) / <alpha-value>)`,
      );
    }
  });

  it('no trae colores de Tailwind: solo los de los tokens y transparent', () => {
    expect(Object.keys(tailwindTheme.colors).sort()).toEqual(
      ['transparent', ...colorNames].sort(),
    );
  });

  it('el espaciado, los radios y los tamaños de letra salen de los tokens en px', () => {
    const px = (scale: Record<string, number>) =>
      Object.fromEntries(
        Object.entries(scale).map(([key, value]) => [key, `${value}px`]),
      );
    expect(tailwindTheme.spacing).toEqual(px(spacing));
    expect(tailwindTheme.borderRadius).toEqual(px(radius));
    expect(tailwindTheme.fontSize).toEqual(px(fontSize));
  });

  it('min-h-touch y min-w-touch miden el objetivo táctil mínimo', () => {
    expect(tailwindTheme.extend.minHeight.touch).toBe(`${touchTarget}px`);
    expect(tailwindTheme.extend.minWidth.touch).toBe(`${touchTarget}px`);
  });
});
