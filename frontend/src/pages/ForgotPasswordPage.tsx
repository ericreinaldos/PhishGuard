import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AtSign, Send } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isAuthServiceError, requestPasswordReset } from '@/services/authService';
import { focusFirstInvalid } from '@/utils/focus';
import { isValidEmail } from '@/utils/validation';

/** Siempre el mismo, exista o no el correo: así no se revela quién tiene cuenta. */
const RESET_SENT_MESSAGE = 'Si el correo está registrado, te hemos enviado un enlace para restablecer la contraseña.';
const RESET_FALLBACK_ERROR = 'No se ha podido enviar el enlace. Inténtalo de nuevo más tarde.';

export function ForgotPasswordPage() {
  useDocumentTitle('Recuperar contraseña');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSent(false);
    setSubmitError(null);
    const error = !email.trim()
      ? 'Introduce tu correo electrónico.'
      : !isValidEmail(email)
        ? 'El formato del correo no es válido.'
        : undefined;
    setEmailError(error);
    if (error) {
      focusFirstInvalid(e.currentTarget as HTMLFormElement);
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (error) {
      setSubmitError(isAuthServiceError(error) ? error.message : RESET_FALLBACK_ERROR);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <p className="eyebrow">Recuperación</p>
      <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
        ¿Olvidaste tu <span className="text-accent-strong">contraseña</span>?
      </h1>
      <p className="mt-4 text-[17px] leading-relaxed text-muted">
        Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva. El enlace caduca a los pocos minutos.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        <Input
          id="forgot-email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          icon={AtSign}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
          }}
          error={emailError}
        />

        {sent && (
          <Alert tone="info" title="Revisa tu correo">
            {RESET_SENT_MESSAGE}
          </Alert>
        )}
        {submitError && <Alert tone="danger">{submitError}</Alert>}

        <Button type="submit" size="lg" fullWidth leftIcon={Send} loading={submitting}>
          Enviar enlace
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        ¿Ya la recuerdas?{' '}
        <Link to="/login" className="font-medium text-accent hover:text-fg">
          Inicia sesión
        </Link>
      </p>
    </>
  );
}
