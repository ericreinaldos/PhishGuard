import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AtSign, KeyRound, LogIn } from 'lucide-react';
import { Input, PasswordInput } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isAuthServiceError, login } from '@/services/authService';
import type { LoginRedirectState } from '@/routes/RequireAuth';
import type { LoginCredentials } from '@/types/user';
import { focusFirstInvalid } from '@/utils/focus';
import { isValidEmail } from '@/utils/validation';

type Errors = Partial<Record<'email' | 'password', string>>;

const LOGIN_FALLBACK_ERROR = 'No se ha podido iniciar sesión. Inténtalo de nuevo más tarde.';

function validate(values: LoginCredentials): Errors {
  const errors: Errors = {};
  if (!values.email.trim()) errors.email = 'Introduce tu correo electrónico.';
  else if (!isValidEmail(values.email)) errors.email = 'El formato del correo no es válido.';
  if (!values.password) errors.password = 'Introduce tu contraseña.';
  return errors;
}

export function LoginPage() {
  useDocumentTitle('Iniciar sesión');
  const redirectState = useLocation().state as LoginRedirectState | null;
  const expired = Boolean(redirectState?.expired);
  const passwordUpdated = Boolean(redirectState?.passwordUpdated);
  const [values, setValues] = useState<LoginCredentials>({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = <K extends keyof LoginCredentials>(key: K, value: LoginCredentials[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length) {
      focusFirstInvalid(e.currentTarget as HTMLFormElement);
      return;
    }

    setSubmitting(true);
    try {
      // Al aparecer la sesión, <GuestOnly> lleva a la página que se quería visitar o al panel.
      await login({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setSubmitError(isAuthServiceError(error) ? error.message : LOGIN_FALLBACK_ERROR);
      // Se conserva el correo, pero hay que volver a escribir la contraseña.
      setValues((v) => ({ ...v, password: '' }));
      setSubmitting(false);
    }
  };

  return (
    <>
      <p className="eyebrow">Acceso</p>
      <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
        Bienvenido <span className="text-accent-strong">de nuevo</span>
      </h1>
      <p className="mt-4 text-[17px] leading-relaxed text-muted">Inicia sesión para consultar tu historial de análisis.</p>

      {expired && (
        <Alert tone="warning" className="mt-8">
          Tu sesión ha caducado. Inicia sesión de nuevo.
        </Alert>
      )}
      {passwordUpdated && (
        <Alert tone="success" className="mt-8">
          Contraseña actualizada. Inicia sesión con la nueva contraseña.
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        <Input
          id="email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          icon={AtSign}
          value={values.email}
          onChange={(e) => set('email', e.target.value)}
          error={errors.email}
        />
        <PasswordInput
          id="password"
          label="Contraseña"
          autoComplete="current-password"
          icon={KeyRound}
          value={values.password}
          onChange={(e) => set('password', e.target.value)}
          error={errors.password}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="inline-flex min-h-6 items-center rounded text-xs text-accent transition-colors hover:text-fg">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        {submitError && <Alert tone="danger">{submitError}</Alert>}

        <Button type="submit" size="lg" fullWidth leftIcon={LogIn} loading={submitting}>
          Iniciar sesión
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        ¿No tienes cuenta?{' '}
        <Link to="/register" className="font-medium text-accent hover:text-fg">
          Regístrate
        </Link>
      </p>
    </>
  );
}
