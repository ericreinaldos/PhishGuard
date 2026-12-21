import { useNavigate } from 'react-router-dom';
import { useAuth } from './useAuth';
import { useToast } from './useToast';

/**
 * Cierra la sesión de Supabase en este navegador, lleva a la portada y lo avisa.
 * El cierre nunca falla de cara al usuario, así que no hay error que mostrar.
 */
export function useLogout() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { notify } = useToast();

  return async () => {
    await signOut();
    navigate('/', { replace: true });
    notify({ tone: 'info', title: 'Sesión cerrada', description: 'Has cerrado sesión en este dispositivo.' });
  };
}
