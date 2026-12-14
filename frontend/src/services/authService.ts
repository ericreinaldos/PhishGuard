import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { LoginCredentials, RegisterPayload, User } from '@/types/user';
import { supabase } from '@/lib/supabase';
import { ServiceUnavailableError } from './apiClient';

/**
 * Servicio de autenticación.
 * El registro usa Supabase Auth; el inicio y el cierre de sesión siguen pendientes.
 */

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
  registerFailed: 'No se ha podido crear la cuenta. Inténtalo de nuevo más tarde.',
};

/** Traduce un error de Supabase a un mensaje genérico en español. */
function toRegisterError(error: unknown): AuthServiceError {
  if (isAuthRetryableFetchError(error)) return new AuthServiceError(MESSAGES.network);
  if (isAuthApiError(error)) {
    if (error.code === 'weak_password') return new AuthServiceError(MESSAGES.weakPassword);
    if (
      error.code === 'over_email_send_rate_limit' ||
      error.code === 'over_request_rate_limit' ||
      error.status === 429
    ) {
      return new AuthServiceError(MESSAGES.rateLimit);
    }
    if (error.code === 'email_address_invalid') return new AuthServiceError(MESSAGES.invalidEmail);
  }
  return new AuthServiceError(MESSAGES.registerFailed);
}

export async function login(_credentials: LoginCredentials): Promise<User> {
  throw new ServiceUnavailableError('Inicio de sesión');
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
  let error: unknown;
  try {
    ({ error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: { name: payload.name },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    }));
  } catch (unexpected) {
    error = unexpected;
  }

  if (!error) return;
  // Por si la confirmación de correo se desactivara: tampoco se revela que el correo existe.
  if (isAuthApiError(error) && error.code === 'user_already_exists') return;
  throw toRegisterError(error);
}

export async function logout(): Promise<void> {
  throw new ServiceUnavailableError('Cierre de sesión');
}
