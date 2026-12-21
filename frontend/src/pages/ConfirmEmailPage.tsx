import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogIn, Mail, Settings, UserPlus, type LucideIcon } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/hooks/useToast';
import {
  EMAIL_LINK_TYPES,
  confirmEmailLink,
  isAuthServiceError,
  type EmailLinkType,
} from '@/services/authService';

interface EmailLink {
  tokenHash: string;
  type: EmailLinkType;
}

/** Datos del enlace guardados en el historial de la pestaña, fuera de la URL. */
interface ConfirmLocationState {
  emailLink?: EmailLink;
}

const CHECK_FAILED = 'No se ha podido comprobar el enlace. Inténtalo de nuevo más tarde.';

/** Solo se aceptan los tipos de nuestras plantillas y un token con forma de token. */
function parseLink(tokenHash: unknown, type: unknown): EmailLink | null {
  if (typeof tokenHash !== 'string' || !/^[A-Za-z0-9_-]{1,256}$/.test(tokenHash)) return null;
  if (typeof type !== 'string' || !(EMAIL_LINK_TYPES as readonly string[]).includes(type)) return null;
  return { tokenHash, type: type as EmailLinkType };
}

/** Textos de la pantalla según el correo del que viene el enlace. */
const COPY: Record<EmailLinkType, { eyebrow: string; title: string; accent: string; text: string }> = {
  signup: {
    eyebrow: 'Registro',
    title: 'Confirma tu',
    accent: 'cuenta',
    text: 'Pulsa «Continuar» para confirmar tu correo y entrar en PhishGuard.',
  },
  recovery: {
    eyebrow: 'Recuperación',
    title: 'Restablece tu',
    accent: 'contraseña',
    text: 'Pulsa «Continuar» para elegir una contraseña nueva.',
  },
  email_change: {
    eyebrow: 'Cuenta',
    title: 'Confirma tu',
    accent: 'correo',
    text: 'Pulsa «Continuar» para confirmar el cambio de correo electrónico.',
  },
  magiclink: {
    eyebrow: 'Acceso',
    title: 'Inicia',
    accent: 'sesión',
    text: 'Pulsa «Continuar» para entrar en PhishGuard.',
  },
};

/** Qué hacer si el enlace no vale, según el tipo. Sin tipo conocido, volver al login. */
const RETRY: Record<EmailLinkType | 'unknown', { hint: string; to: string; label: string; icon: LucideIcon }> = {
  signup: {
    hint: 'Vuelve a registrarte con el mismo correo y te enviaremos un enlace nuevo.',
    to: '/register',
    label: 'Volver a registrarme',
    icon: UserPlus,
  },
  recovery: {
    hint: 'Pide un enlace nuevo. Los enlaces caducan a los 10 minutos y solo sirven una vez.',
    to: '/forgot-password',
    label: 'Pedir un enlace nuevo',
    icon: Mail,
  },
  email_change: {
    hint: 'Vuelve a pedir el cambio de correo desde los ajustes de tu cuenta.',
    to: '/settings',
    label: 'Ir a ajustes',
    icon: Settings,
  },
  magiclink: {
    hint: 'Inicia sesión de nuevo para recibir otro enlace.',
    to: '/login',
    label: 'Ir a iniciar sesión',
    icon: LogIn,
  },
  unknown: {
    hint: 'Abre el enlace directamente desde el último correo que te hayamos enviado. Los enlaces caducan a los 10 minutos y solo sirven una vez.',
    to: '/login',
    label: 'Ir a iniciar sesión',
    icon: LogIn,
  },
};

type Status = 'ready' | 'verifying' | 'invalid' | 'other-email-pending';

/**
 * Página a la que llevan los enlaces de los correos de Supabase:
 * /auth/confirm?token_hash=…&type=…, en nuestro dominio y no en supabase.co.
 *
 * - No comprueba el enlace al abrirse, sino al pulsar «Continuar»: algunos
 *   filtros de correo abren los enlaces con un navegador automático antes que
 *   la persona, y si la página lo comprobara sola, lo gastarían.
 * - Quita el token de la barra de direcciones (queda en el historial de la
 *   pestaña, para que una recarga siga funcionando).
 * - El destino sale de una lista fija según el tipo, nunca de la URL, así que
 *   no se puede usar para redirigir fuera.
 * - Está fuera de <GuestOnly> y <RequireAuth>: debe funcionar con o sin sesión.
 */
export function ConfirmEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useToast();

  const fromUrl = new URLSearchParams(location.search);
  const link =
    parseLink(fromUrl.get('token_hash'), fromUrl.get('type')) ??
    parseLink(
      (location.state as ConfirmLocationState | null)?.emailLink?.tokenHash,
      (location.state as ConfirmLocationState | null)?.emailLink?.type,
    );

  const [status, setStatus] = useState<Status>(link ? 'ready' : 'invalid');
  const [error, setError] = useState<string | null>(null);

  useDocumentTitle(link ? `${COPY[link.type].title} ${COPY[link.type].accent}` : 'Enlace no válido');

  // Saca el token de la URL en cuanto se abre la página.
  useEffect(() => {
    if (!location.search) return;
    const state: ConfirmLocationState = link ? { emailLink: link } : {};
    navigate(location.pathname, { replace: true, state });
  }, [link, location.pathname, location.search, navigate]);

  const handleContinue = async () => {
    if (!link) return;
    setStatus('verifying');
    setError(null);
    try {
      const result = await confirmEmailLink(link.tokenHash, link.type);
      if (result === 'other-email-pending') {
        setStatus('other-email-pending');
        return;
      }
    } catch (err) {
      if (isAuthServiceError(err) && err.reason === 'link_invalid') {
        setStatus('invalid');
        return;
      }
      // Fallo de red o del servidor: el enlace puede seguir valiendo, se deja reintentar.
      setError(isAuthServiceError(err) ? err.message : CHECK_FAILED);
      setStatus('ready');
      return;
    }

    switch (link.type) {
      case 'recovery':
        // El evento PASSWORD_RECOVERY ya ha activado el modo recuperación.
        navigate('/reset-password', { replace: true });
        break;
      case 'signup':
        notify({ tone: 'success', title: 'Cuenta confirmada', description: 'Ya puedes usar PhishGuard.' });
        navigate('/dashboard', { replace: true });
        break;
      case 'email_change':
        notify({ tone: 'success', title: 'Correo actualizado', description: 'Tu cuenta ya usa la nueva dirección.' });
        navigate('/settings', { replace: true });
        break;
      case 'magiclink':
        navigate('/dashboard', { replace: true });
        break;
    }
  };

  if (status === 'invalid') {
    const retry = RETRY[link?.type ?? 'unknown'];
    return (
      <>
        <p className="eyebrow">{link ? COPY[link.type].eyebrow : 'Enlace'}</p>
        <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
          Enlace <span className="text-accent-strong">no válido</span>
        </h1>
        <Alert tone="warning" title="El enlace no es válido, ya se ha usado o ha caducado" className="mt-8">
          {retry.hint}
        </Alert>
        <div className="mt-6">
          <ButtonLink to={retry.to} size="lg" fullWidth leftIcon={retry.icon}>
            {retry.label}
          </ButtonLink>
        </div>
      </>
    );
  }

  if (status === 'other-email-pending') {
    return (
      <>
        <p className="eyebrow">Cuenta</p>
        <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
          Falta <span className="text-accent-strong">un paso</span>
        </h1>
        <Alert tone="info" title="Confirmación recibida" className="mt-8">
          Abre también el enlace que hemos enviado a tu otra dirección de correo para terminar el cambio.
        </Alert>
        <div className="mt-6">
          <ButtonLink to="/settings" size="lg" fullWidth leftIcon={Settings}>
            Ir a ajustes
          </ButtonLink>
        </div>
      </>
    );
  }

  // Aquí link no es null: sin enlace válido el estado es 'invalid'.
  const copy = COPY[link!.type];
  return (
    <>
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
        {copy.title} <span className="text-accent-strong">{copy.accent}</span>
      </h1>
      <p className="mt-4 text-[17px] leading-relaxed text-muted">{copy.text}</p>

      {error && (
        <Alert tone="danger" className="mt-8">
          {error}
        </Alert>
      )}

      <Button
        type="button"
        size="lg"
        fullWidth
        leftIcon={ArrowRight}
        loading={status === 'verifying'}
        onClick={handleContinue}
        className="mt-8"
      >
        Continuar
      </Button>

      <p className="mt-6 text-sm leading-relaxed text-subtle">
        Te pedimos pulsar el botón para que los filtros de correo que abren los enlaces de forma automática no lo gasten antes que tú.
      </p>
    </>
  );
}
