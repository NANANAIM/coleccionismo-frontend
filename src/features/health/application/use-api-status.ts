import { useQuery } from '@tanstack/react-query';

import { toApiStatus, type HealthReport } from '../domain/api-status';

export const apiStatusQueryKey = ['api-status'] as const;

/**
 * Estado de la API para mostrar en pantalla. Recibe la consulta como
 * parámetro: application no conoce la capa infrastructure.
 */
export function useApiStatus(fetchHealth: () => Promise<HealthReport>) {
  return useQuery({
    queryKey: apiStatusQueryKey,
    queryFn: async () => toApiStatus(await fetchHealth()),
  });
}
