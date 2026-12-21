import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { logout } from '@/services/authService';
import type { SessionUser } from '@/types/user';

/**
 * Por qué terminó la última sesión:
 *   - 'manual': el usuario pulsó "Cerrar sesión".
 *   - 'expired': la sesión caducó o se cerró desde otra pestaña.
 *   - null: no ha terminado ninguna sesión desde que se cargó la página.
 */
export type SignOutReason = 'manual' | 'expired' | null;

export interface AuthContextValue {
  /** Usuario conectado, o null si no hay sesión. */
  user: SessionUser | null;
  /** True mientras se recupera la sesión guardada al cargar la app. */
  loading: boolean;
  signOutReason: SignOutReason;
  /**
   * True si la sesión actual viene del enlace de recuperación de contraseña
   * (evento PASSWORD_RECOVERY) y aún no se ha fijado la nueva contraseña.
   */
  recoveryMode: boolean;
  /**
   * Cierra la sesión marcándolo como cierre voluntario.
   * 'local' (por defecto): solo en este navegador; 'global': en todos los dispositivos.
   */
  signOut: (scope?: 'local' | 'global') => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * La marca de recuperación se guarda en sessionStorage (solo esta pestaña) para
 * que sobreviva a una recarga de /reset-password. Solo decide qué se muestra:
 * quien la activara a mano con una sesión normal no podría cambiar la contraseña,
 * porque el servidor le pediría la actual.
 */
const RECOVERY_KEY = 'phishguard:password-recovery';

function readRecoveryFlag(): boolean {
  try {
    return sessionStorage.getItem(RECOVERY_KEY) === '1';
  } catch {
    return false;
  }
}

function writeRecoveryFlag(active: boolean) {
  try {
    if (active) sessionStorage.setItem(RECOVERY_KEY, '1');
    else sessionStorage.removeItem(RECOVERY_KEY);
  } catch {
    // Sin sessionStorage (modo muy restrictivo): la marca vive solo en memoria.
  }
}

function toSessionUser(user: SupabaseUser): SessionUser {
  const email = user.email ?? '';
  const metaName = user.user_metadata?.name;
  const name = typeof metaName === 'string' ? metaName.trim() : '';
  return {
    id: user.id,
    email,
    // Si no hay nombre en el registro, la parte del correo anterior a la @.
    name: name || email.split('@')[0] || 'Usuario',
    createdAt: user.created_at,
  };
}

/**
 * Mantiene el estado de la sesión de Supabase para toda la app.
 *
 * Al cargar, recupera la sesión guardada en el navegador (getSession) y después
 * escucha los cambios (onAuthStateChange): inicio de sesión, renovación del token,
 * caducidad o cierre desde otra pestaña.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [signOutReason, setSignOutReason] = useState<SignOutReason>(null);
  const [recoveryMode, setRecoveryModeState] = useState(readRecoveryFlag);
  // Se activa justo antes de un cierre voluntario, para distinguirlo de una caducidad.
  const manualSignOut = useRef(false);

  const setRecoveryMode = useCallback((active: boolean) => {
    writeRecoveryFlag(active);
    setRecoveryModeState(active);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session ? toSessionUser(data.session.user) : null);
        // Una marca de recuperación sin sesión es un resto de una pestaña anterior.
        if (!data.session) setRecoveryMode(false);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Aquí solo se actualiza el estado: llamar a otras funciones de Supabase
    // dentro de este callback puede bloquear la librería.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setRecoveryMode(false);
        setSignOutReason(manualSignOut.current ? 'manual' : 'expired');
        return;
      }
      // El usuario ha llegado desde el enlace de "¿Olvidaste tu contraseña?".
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (session) {
        setUser(toSessionUser(session.user));
        if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') setSignOutReason(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [setRecoveryMode]);

  const signOut = useCallback(async (scope: 'local' | 'global' = 'local') => {
    manualSignOut.current = true;
    try {
      // El evento SIGNED_OUT llega mientras se espera a logout().
      await logout(scope);
    } finally {
      manualSignOut.current = false;
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, signOutReason, recoveryMode, signOut }),
    [user, loading, signOutReason, recoveryMode, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
