/** Informe de GET /health, con la forma que usa la app. */
export interface HealthReport {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

/**
 * Estado de la API que muestra la app. «ok» solo si el servidor y la base de
 * datos responden; cualquier otra combinación cuenta como base de datos caída.
 * Si el servidor ni siquiera contesta, no hay informe: eso es un error de la
 * consulta, no un estado.
 */
export type ApiStatus = 'ok' | 'database-down';

export function toApiStatus(report: HealthReport): ApiStatus {
  return report.status === 'ok' && report.database === 'up'
    ? 'ok'
    : 'database-down';
}
