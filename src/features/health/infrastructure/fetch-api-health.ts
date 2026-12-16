import { healthControllerCheck } from '@/api/generated';

import type { HealthReport } from '../domain/api-status';

/** La API no contestó (sin red, apagada, otra dirección) o contestó algo inesperado. */
export class ApiUnreachableError extends Error {
  constructor() {
    super('API unreachable');
    this.name = 'ApiUnreachableError';
  }
}

/**
 * Consulta GET /health. Tanto el 200 como el 503 (base de datos caída) traen
 * un informe; sin respuesta, o con cualquier otra, lanza ApiUnreachableError.
 */
export async function fetchApiHealth(): Promise<HealthReport> {
  const result = await healthControllerCheck();

  if (result.data) {
    return result.data;
  }
  // Sin red el cliente generado devuelve response undefined, aunque su tipo
  // diga lo contrario (src/api/generated/client/client.gen.ts).
  const response: Response | undefined = result.response;
  if (response?.status === 503) {
    return result.error;
  }
  throw new ApiUnreachableError();
}
