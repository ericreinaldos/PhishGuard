import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { LoginCredentials, RegisterPayload } from '@/types/user';
import { supabase } from '@/lib/supabase';

/** Servicio de autenticación con Supabase Auth: registro, inicio y cierre de sesión. */

/**
 * Error de autenticación con un mensaje en español escrito por nosotros.
 * Nunca lleva el texto original de Supabase, para no mostrar detalles internos.
 */
export class AuthServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

export const isAuthServiceError = (error: unknown): error is AuthServiceError =>
  error instanceof AuthServiceError;

const MESSAGES = {
  network: 'No se ha podido conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
  weakPassword: 'La contraseña es demasiado débil. Prueba con una más larga o más difícil de adivinar.',
  rateLimit: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
  invalidEmail: 'Introduce un correo electrónico válido.',
  invalidCredentials: 'Correo o contraseña incorrectos.',
  emailNotConfirmed: 'Confirma tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.',
  registerFailed: 'No se ha podido crear la cuenta. Inténtalo de nuevo más tarde.',
  loginFailed: 'No se ha podido iniciar sesión. Inténtalo de nuevo más tarde.',
};

/**
 * Traduce un error de Supabase a un mensaje genérico en español.
 * Lo que no se reconoce acaba en `fallback`, sin pistas sobre la causa.
 */
function toAuthError(error: unknown, fallback: string): AuthServiceError {
  if (isAuthRetryableFetchError(error)) return new AuthServiceError(MESSAGES.network);
  if (isAuthApiError(error)) {
    switch (error.code) {
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return new AuthServiceError(MESSAGES.rateLimit);
      case 'weak_password':
        return new AuthServiceError(MESSAGES.weakPassword);
      case 'email_address_invalid':
        return new AuthServiceError(MESSAGES.invalidEmail);
      case 'invalid_credentials':
        return new AuthServiceError(MESSAGES.invalidCredentials);
      case 'email_not_confirmed':
        return new AuthServiceError(MESSAGES.emailNotConfirmed);
    }
    if (error.status === 429) return new AuthServiceError(MESSAGES.rateLimit);
  }
  return new AuthServiceError(fallback);
}

/** Ejecuta una llamada a Supabase Auth y devuelve su error, también si la llamada lanza. */
async function authCall(call: () => Promise<{ error: unknown }>): Promise<unknown> {
  try {
    return (await call()).error;
  } catch (unexpected) {
    return unexpected;
  }
}

/**
 * Inicia sesión con correo y contraseña. Supabase guarda la sesión en el
 * navegador (ver src/lib/supabase.ts).
 *
 * Si el correo no existe o la contraseña es incorrecta, Supabase devuelve el
 * mismo error (`invalid_credentials`) y aquí se muestra el mismo mensaje: no se
 * revela cuál de los dos falla. `email_not_confirmed` solo llega si la
 * contraseña es correcta, así que tampoco sirve para averiguar qué correos existen.
 */
export async function login(credentials: LoginCredentials): Promise<void> {
  const error = await authCall(() =>
    supabase.auth.signInWithPassword({ email: credentials.email, password: credentials.password }),
  );
  if (error) throw toAuthError(error, MESSAGES.loginFailed);
}

/**
 * Crea la cuenta en Supabase Auth y envía el correo de confirmación.
 *
 * Con la confirmación de correo activada, Supabase responde igual tanto si el
 * correo es nuevo como si ya estaba registrado (protección contra enumeración
 * de usuarios), así que aquí no se devuelve ningún usuario: la página muestra
 * siempre el mismo mensaje neutro. El nombre viaja en `options.data.name`, que
 * el trigger `handle_new_user` de la base de datos usa para crear la fila en
 * `profiles`.
 */
export async function register(payload: RegisterPayload): Promise<void> {
  const error = await authCall(() =>
    supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: { name: payload.name },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    }),
  );

  if (!error) return;
  // Por si la confirmación de correo se desactivara: tampoco se revela que el correo existe.
  if (isAuthApiError(error) && error.code === 'user_already_exists') return;
  throw toAuthError(error, MESSAGES.registerFailed);
}

/**
 * Cierra la sesión solo en este navegador (`scope: 'local'`); las sesiones
 * abiertas en otros dispositivos siguen activas.
 *
 * No lanza errores: aunque falle la red, Supabase borra la sesión guardada en
 * el navegador, así que para el usuario la sesión queda cerrada igualmente.
 */
export async function logout(): Promise<void> {
  await authCall(() => supabase.auth.signOut({ scope: 'local' }));
}
