import { createQueryClient } from './query-client';

describe('createQueryClient', () => {
  it('las consultas no se repiten durante 30 s y se reintentan 2 veces', () => {
    const { queries } = createQueryClient().getDefaultOptions();
    expect(queries?.staleTime).toBe(30_000);
    expect(queries?.retry).toBe(2);
  });

  it('las mutaciones no se reintentan solas', () => {
    const { mutations } = createQueryClient().getDefaultOptions();
    expect(mutations?.retry).toBe(false);
  });

  it('cada llamada crea un cliente nuevo (sin caché compartida)', () => {
    expect(createQueryClient()).not.toBe(createQueryClient());
  });
});
