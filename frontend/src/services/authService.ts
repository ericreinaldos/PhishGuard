import { isAuthApiError, isAuthRetryableFetchError, isAuthSessionMissingError } from '@supabase/supabase-js';
import type { LoginCredentials, RegisterPayload } from '@/types/user';
import { supabase } from '@/lib/supabase';

/**
 * Servicio de autenticación con Supabase Auth: registro, inicio y cierre de
 * sesión y recuperación de contraseña.
 */

/**
 * Error de autenticación con un mensaje en español escrito por nosotros.
 * Nunca lleva el texto original de Supabase, para no mostrar detalles internos.
 */
export class AuthServiceError extends Error {
  /** 'link_invalid': el enlace del correo no vale (caducado, ya usado o mal copiado). */
  readonly reason?: 'link_invalid';

  constructor(message: string, reason?: 'link_invalid') {
    super(message);
    this.name = 'AuthServiceError';
    this.reason = reason;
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
  samePassword: 'La nueva contraseña debe ser distinta de la anterior.',
  recoveryLinkInvalid: 'El enlace no es válido o ha caducado. Pide uno nuevo.',
  resetRequestFailed: 'No se ha podido enviar el enlace. Inténtalo de nuevo más tarde.',
  updatePasswordFailed: 'No se ha podido cambiar la contraseña. Inténtalo de nuevo más tarde.',
  linkInvalid: 'El enlace no es válido, ya se ha usado o ha caducado.',
  linkFailed: 'No se ha podido comprobar el enlace. Inténtalo de nuevo más tarde.',
};

/**
 * Dirección base de la web que abre el usuario: http://localhost:5173 en local
 * y https://www.phishguard.org.es en producción. Se manda a Supabase como
 * `redirectTo` y las plantillas de correo la usan como {{ .RedirectTo }} para
 * montar el enlace {{ .RedirectTo }}/auth/confirm?token_hash=…&type=…, así que
 * va sin ruta ni barra final. Tiene que estar en Redirect URLs, o Supabase usa
 * la Site URL en su lugar.
 */
const appOrigin = () => window.location.origin;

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
      case 'same_password':
        return new AuthServiceError(MESSAGES.samePassword);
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
        emailRedirectTo: appOrigin(),
      },
    }),
  );

  if (!error) return;
  // Por si la confirmación de correo se desactivara: tampoco se revela que el correo existe.
  if (isAuthApiError(error) && error.code === 'user_already_exists') return;
  throw toAuthError(error, MESSAGES.registerFailed);
}

/**
 * Pide el correo para restablecer la contraseña. El enlace lleva a
 * /auth/confirm, que tras comprobarlo manda a /reset-password.
 *
 * Si el correo no está registrado, Supabase no envía nada pero responde igual
 * que si lo estuviera (protección contra enumeración de usuarios): la página
 * muestra siempre el mismo mensaje neutro. Solo los fallos reales (red,
 * demasiados intentos) llegan como error, y no dependen de si el correo existe.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const error = await authCall(() =>
    supabase.auth.resetPasswordForEmail(email, {
      redirectTo: appOrigin(),
    }),
  );
  if (error) throw toAuthError(error, MESSAGES.resetRequestFailed);
}

/** Tipos de enlace que mandan nuestras plantillas de correo (parámetro `type`). */
export const EMAIL_LINK_TYPES = ['signup', 'recovery', 'email_change', 'magiclink'] as const;
export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

/**
 * - 'session': enlace aceptado; Supabase ha abierto la sesión.
 * - 'other-email-pending': cambio de correo seguro; falta abrir el enlace
 *   enviado a la otra dirección.
 */
export type EmailLinkResult = 'session' | 'other-email-pending';

/**
 * Comprueba el enlace de un correo de Supabase (confirmación, recuperación,
 * cambio de correo o magic link) con verifyOtp.
 *
 * Los enlaces de los correos apuntan a nuestro dominio (/auth/confirm) con el
 * token en `token_hash`, no a supabase.co. Cada enlace sirve una sola vez:
 * al usarlo, Supabase borra el token, así que uno ya usado y uno caducado dan
 * el mismo error (`otp_expired`).
 *
 * Con type 'recovery', Supabase lanza el evento PASSWORD_RECOVERY y el
 * AuthContext activa el modo recuperación, igual que con el enlace antiguo.
 */
export async function confirmEmailLink(tokenHash: string, type: EmailLinkType): Promise<EmailLinkResult> {
  let result: Awaited<ReturnType<typeof supabase.auth.verifyOtp>>;
  try {
    result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  } catch (unexpected) {
    throw toAuthError(unexpected, MESSAGES.linkFailed);
  }

  const { data, error } = result;
  if (error) {
    if (isAuthApiError(error) && (error.code === 'otp_expired' || error.code === 'validation_failed' || error.status === 403)) {
      throw new AuthServiceError(MESSAGES.linkInvalid, 'link_invalid');
    }
    throw toAuthError(error, MESSAGES.linkFailed);
  }
  if (data.session) return 'session';
  // Con el cambio de correo seguro, el primer enlace se acepta sin abrir sesión.
  if (type === 'email_change') return 'other-email-pending';
  throw new AuthServiceError(MESSAGES.linkFailed);
}

/**
 * Guarda la nueva contraseña usando la sesión de recuperación que crea el
 * enlace del correo.
 *
 * Aunque en Supabase esté activado "Require current password when updating",
 * el servidor no pide la contraseña actual en una sesión de recuperación
 * (el usuario no la conoce); en una sesión normal sí la exigiría.
 */
export async function updatePassword(password: string): Promise<void> {
  const error = await authCall(() => supabase.auth.updateUser({ password }));
  if (!error) return;
  // Sin sesión de recuperación válida: el enlace ha caducado o ya se usó.
  if (
    isAuthSessionMissingError(error) ||
    (isAuthApiError(error) && (error.code === 'session_not_found' || error.code === 'session_expired' || error.status === 401))
  ) {
    throw new AuthServiceError(MESSAGES.recoveryLinkInvalid);
  }
  throw toAuthError(error, MESSAGES.updatePasswordFailed);
}

/**
 * Cierra la sesión.
 *   - 'local' (por defecto): solo en este navegador; las sesiones abiertas en
 *     otros dispositivos siguen activas.
 *   - 'global': en todos los dispositivos. Se usa tras cambiar la contraseña,
 *     para que quien tuviera una sesión abierta con la anterior pierda el acceso.
 *
 * No lanza errores. En modo local, Supabase borra la sesión del navegador antes
 * de llamar al servidor. En modo global, si el servidor no responde, se cierra
 * al menos aquí.
 */
export async function logout(scope: 'local' | 'global' = 'local'): Promise<void> {
  const error = await authCall(() => supabase.auth.signOut({ scope }));
  if (error && scope === 'global') {
    await authCall(() => supabase.auth.signOut({ scope: 'local' }));
  }
}
