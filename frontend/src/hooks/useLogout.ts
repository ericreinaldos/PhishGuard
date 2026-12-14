import { useNavigate } from 'react-router-dom';
import { logout } from '@/services/authService';
import { useToast } from './useToast';

/**
 * Cierra la sesión de Supabase en este navegador, lleva a la portada y lo avisa.
 * `authService.logout()` nunca falla de cara al usuario, así que no hay error que mostrar.
 */
export function useLogout() {
  const navigate = useNavigate();
  const { notify } = useToast();

  return async () => {
    await logout();
    navigate('/', { replace: true });
    notify({ tone: 'info', title: 'Sesión cerrada', description: 'Has cerrado sesión en este dispositivo.' });
  };
}
