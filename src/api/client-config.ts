import type { CreateClientConfig } from './generated/client.gen';

// Configuración del cliente generado. EXPO_PUBLIC_API_URL es pública (va en el
// paquete de la app): ver .env.example.
export const createClientConfig: CreateClientConfig = (config) => ({
  ...config,
  baseUrl: process.env.EXPO_PUBLIC_API_URL,
});
