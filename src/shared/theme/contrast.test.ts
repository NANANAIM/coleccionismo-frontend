import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('da 21 entre blanco y negro, en cualquier orden', () => {
    expect(contrastRatio('255 255 255', '0 0 0')).toBeCloseTo(21, 5);
    expect(contrastRatio('0 0 0', '255 255 255')).toBeCloseTo(21, 5);
  });

  it('da 1 entre un color y sí mismo', () => {
    expect(contrastRatio('79 70 229', '79 70 229')).toBe(1);
  });

  it('coincide con el valor de referencia de WCAG para #767676 sobre blanco (4,54)', () => {
    expect(contrastRatio('118 118 118', '255 255 255')).toBeCloseTo(4.54, 2);
  });
});
