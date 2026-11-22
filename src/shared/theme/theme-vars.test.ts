import { colorVar, rgb } from './theme-vars';

describe('theme-vars', () => {
  it('colorVar da el nombre de la variable CSS de un color', () => {
    expect(colorVar('brand')).toBe('--color-brand');
  });

  it('rgb convierte los canales en un color CSS', () => {
    expect(rgb('79 70 229')).toBe('rgb(79, 70, 229)');
  });
});
