import { resolveLanguage } from './language';

describe('resolveLanguage', () => {
  it('usa el idioma del dispositivo si la app lo tiene', () => {
    expect(resolveLanguage(['en'])).toBe('en');
    expect(resolveLanguage(['es'])).toBe('es');
  });

  it('ignora la región y las mayúsculas', () => {
    expect(resolveLanguage(['es-VE'])).toBe('es');
    expect(resolveLanguage(['EN_us'])).toBe('en');
  });

  it('toma el primer idioma preferido que la app tenga', () => {
    expect(resolveLanguage(['fr', 'en', 'es'])).toBe('en');
  });

  it('cae en español si ningún idioma del dispositivo está disponible', () => {
    expect(resolveLanguage(['fr', 'pt-BR'])).toBe('es');
    expect(resolveLanguage([])).toBe('es');
    expect(resolveLanguage([null])).toBe('es');
  });
});
