import { QueryClient } from '@tanstack/react-query';

/** Cliente de TanStack Query con los valores por defecto de la app. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Evita repetir la misma petición al cambiar de pantalla.
        staleTime: 30_000,
        retry: 2,
      },
      mutations: {
        // Una marca o un alta no se reintentan solas: se avisa y la persona decide.
        retry: false,
      },
    },
  });
}
