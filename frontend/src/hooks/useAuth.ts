import { useContext } from 'react';
import { AuthContext } from '@/context/AuthContext';
import type { SessionUser } from '@/types/user';

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}

/**
 * Usuario conectado, para componentes que solo se muestran con sesión
 * (dentro de <RequireAuth>), donde nunca es null.
 */
export function useCurrentUser(): SessionUser {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser debe usarse dentro de <RequireAuth>');
  return user;
}
