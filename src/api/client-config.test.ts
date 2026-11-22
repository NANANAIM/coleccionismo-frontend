type ClientModule = typeof import('./generated/client.gen');
type ConfigModule = typeof import('./client-config');

describe('cliente de la API', () => {
  const original = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.prueba.test';
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = original;
  });

  it('el cliente generado usa EXPO_PUBLIC_API_URL como URL base', () => {
    jest.isolateModules(() => {
      // El cliente se crea al importar el módulo generado.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { client } = require('./generated/client.gen') as ClientModule;
      expect(client.getConfig().baseUrl).toBe('https://api.prueba.test');
    });
  });

  it('createClientConfig conserva el resto de la configuración', () => {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createClientConfig } = require('./client-config') as ConfigModule;
      const headers = { 'X-Prueba': '1' };
      expect(createClientConfig({ headers })).toEqual({
        headers,
        baseUrl: 'https://api.prueba.test',
      });
    });
  });
});
