import { apiGet } from './apiClient';

/** Respuesta de GET /api/health/db cuando el backend llega a la base de datos. */
export interface DatabaseHealth {
  status: 'ok';
  database: 'ok';
}

/**
 * Comprueba la cadena completa frontend → backend → Supabase.
 * Si el backend no llega a la base de datos responde 503 y esto lanza ApiError.
 */
export function checkDatabaseHealth(): Promise<DatabaseHealth> {
  return apiGet<DatabaseHealth>('/health/db');
}
