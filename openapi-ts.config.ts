import { defineConfig } from '@hey-api/openapi-ts';

// Cliente tipado de la API, generado desde openapi.json (copia del contrato del
// backend). No editar src/api/generated a mano: npm run api:generate.
export default defineConfig({
  input: './openapi.json',
  output: {
    path: './src/api/generated',
    postProcess: ['prettier'],
  },
  plugins: [
    {
      name: '@hey-api/client-fetch',
      // URL de la API y demás opciones del cliente: src/api/client-config.ts.
      runtimeConfigPath: '@/api/client-config',
    },
    '@hey-api/typescript',
    '@hey-api/sdk',
  ],
});
