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
  /** Cierra la sesión en este navegador, marcándolo como cierre voluntario. */
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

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
  // Se activa justo antes de un cierre voluntario, para distinguirlo de una caducidad.
  const manualSignOut = useRef(false);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setUser(data.session ? toSessionUser(data.session.user) : null);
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
        setSignOutReason(manualSignOut.current ? 'manual' : 'expired');
        return;
      }
      if (session) {
        setUser(toSessionUser(session.user));
        if (event === 'SIGNED_IN') setSignOutReason(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    manualSignOut.current = true;
    try {
      // El evento SIGNED_OUT llega mientras se espera a logout().
      await logout();
    } finally {
      manualSignOut.current = false;
    }
  }, []);

  const value = useMemo(() => ({ user, loading, signOutReason, signOut }), [user, loading, signOutReason, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
