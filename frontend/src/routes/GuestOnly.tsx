import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { safeRedirect } from '@/utils/safeRedirect';
import type { LoginRedirectState } from './RequireAuth';
import { AuthLoading } from './AuthLoading';

/**
 * Para /login y /register: con sesión iniciada no tienen sentido, así que se
 * redirige a la ruta que se quería visitar (validada) o a /dashboard.
 * También es lo que lleva al usuario al panel tras iniciar sesión y al volver
 * del enlace de confirmación del correo.
 */
export function GuestOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoading />;
  if (user) {
    const state = location.state as LoginRedirectState | null;
    return <Navigate to={safeRedirect(state?.from)} replace />;
  }
  return <Outlet />;
}
