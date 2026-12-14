import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AuthLoading } from './AuthLoading';

/** Datos que viajan a /login en el state del router (no en la URL). */
export interface LoginRedirectState {
  /** Ruta a la que se quería ir; se valida con safeRedirect antes de usarla. */
  from?: string;
  /** La sesión caducó o se cerró en otra pestaña. */
  expired?: boolean;
  /** Se acaba de restablecer la contraseña. */
  passwordUpdated?: boolean;
}

/**
 * Exige sesión para las rutas que envuelve. Solo controla lo que se ve en
 * pantalla: la protección de los datos debe estar en el backend.
 */
export function RequireAuth() {
  const { user, loading, signOutReason, recoveryMode } = useAuth();
  const location = useLocation();

  // Sin esto, un usuario conectado vería un salto a /login al recargar la página.
  if (loading) return <AuthLoading />;

  if (!user) {
    // Cierre voluntario: a la portada (useLogout muestra el aviso).
    if (signOutReason === 'manual') return <Navigate to="/" replace />;
    const state: LoginRedirectState = {
      from: location.pathname + location.search + location.hash,
      expired: signOutReason === 'expired',
    };
    return <Navigate to="/login" replace state={state} />;
  }

  // El enlace de recuperación crea una sesión completa: no se puede usar para
  // entrar en la app sin haber fijado antes una contraseña nueva.
  if (recoveryMode) return <Navigate to="/reset-password" replace />;

  return <Outlet />;
}
