/**
 * Punto único de configuración para hablar con el backend (FastAPI).
 *
 * El frontend nunca se conecta a la base de datos: todas las peticiones pasan
 * por aquí y van a la URL de VITE_API_URL, que ya incluye el prefijo /api
 * (p. ej. http://localhost:8000/api). Los servicios que aún no están
 * integrados siguen lanzando `ServiceUnavailableError`.
 */

// Se quitan las barras finales para que `${API_BASE_URL}/ruta` no quede con "//".
export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

if (!API_BASE_URL) {
  console.warn('[api] Falta VITE_API_URL: las llamadas al backend fallarán.');
}

/** Indica que la funcionalidad depende de un backend que aún no está integrado. */
export class ServiceUnavailableError extends Error {
  constructor(feature: string) {
    super(`${feature}: pendiente de integración con el backend.`);
    this.name = 'ServiceUnavailableError';
  }
}

export const isServiceUnavailable = (error: unknown): error is ServiceUnavailableError =>
  error instanceof ServiceUnavailableError;

/** El backend respondió, pero con un código de error (4xx o 5xx). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Petición GET al backend que devuelve el JSON de la respuesta.
 * `path` es relativo a VITE_API_URL y empieza por "/", p. ej. "/health/db".
 */
export async function apiGet<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    // fetch solo falla así si no hay respuesta: backend apagado, URL mal o CORS.
    throw new ApiError(0, 'No se pudo contactar con el backend.');
  }

  if (!response.ok) {
    // FastAPI devuelve los errores como {"detail": "..."}.
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new ApiError(response.status, body?.detail ?? `Error HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}
