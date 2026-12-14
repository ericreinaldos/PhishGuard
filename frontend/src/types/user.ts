export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  acceptTerms: boolean;
}

/**
 * Usuario con sesión iniciada, tal como lo conoce Supabase Auth en el navegador.
 * No incluye el rol: está en la tabla `profiles` y solo lo podrá devolver el backend.
 */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}
