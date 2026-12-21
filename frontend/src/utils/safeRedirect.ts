const DEFAULT_TARGET = '/dashboard';

/**
 * Devuelve `target` solo si es una ruta interna de la aplicación; si no, `/dashboard`.
 *
 * Evita las redirecciones abiertas (open redirect): un atacante no puede hacer que,
 * tras iniciar sesión, la web lleve a otro dominio. Se rechaza:
 *   - lo que no empieza por "/" (p. ej. "https://malo.com"),
 *   - "//malo.com" y cualquier barra invertida ("/\malo.com"), que el navegador
 *     interpreta como otro dominio,
 *   - caracteres de control, que el navegador elimina y podrían formar "//",
 *   - /login y /register, que con sesión volverían a redirigir sin fin.
 */
export function safeRedirect(target: unknown): string {
  if (typeof target !== 'string') return DEFAULT_TARGET;
  if (!target.startsWith('/') || target.startsWith('//') || target.includes('\\')) return DEFAULT_TARGET;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F]/.test(target)) return DEFAULT_TARGET;
  if (/^\/(login|register)(?=$|[/?#])/.test(target)) return DEFAULT_TARGET;
  return target;
}
