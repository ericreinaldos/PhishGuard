import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LayoutDashboard, Mail, Save } from 'lucide-react';
import { PasswordInput } from '@/components/ui/Input';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/hooks/useAuth';
import { isAuthServiceError, updatePassword } from '@/services/authService';
import type { LoginRedirectState } from '@/routes/RequireAuth';
import { focusFirstInvalid } from '@/utils/focus';
import { isStrongPassword } from '@/utils/validation';

interface FormValues {
  password: string;
  confirm: string;
}

type Errors = Partial<Record<keyof FormValues, string>>;

const UPDATE_FALLBACK_ERROR = 'No se ha podido cambiar la contraseña. Inténtalo de nuevo más tarde.';

function validate(v: FormValues): Errors {
  const errors: Errors = {};
  if (!isStrongPassword(v.password)) errors.password = 'La contraseña no cumple los requisitos.';
  if (!v.confirm) errors.confirm = 'Repite la contraseña.';
  else if (v.confirm !== v.password) errors.confirm = 'Las contraseñas no coinciden.';
  return errors;
}

/**
 * Página a la que lleva el enlace de "¿Olvidaste tu contraseña?".
 *
 * El enlace crea una sesión de recuperación (evento PASSWORD_RECOVERY). Solo con
 * ella se muestra el formulario; si se abre la página a mano o el enlace ha
 * caducado, se ofrece pedir otro. No está dentro de <GuestOnly>, que mandaría
 * al panel a cualquiera con sesión, incluida la de recuperación.
 */
export function ResetPasswordPage() {
  useDocumentTitle('Nueva contraseña');
  const navigate = useNavigate();
  const { user, loading, recoveryMode, signOut } = useAuth();
  const [values, setValues] = useState<FormValues>({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Tras guardar: evita que, al cerrarse la sesión, se vea un instante el aviso de enlace no válido.
  const [finishing, setFinishing] = useState(false);

  const set = (key: keyof FormValues, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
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
      await updatePassword(values.password);
    } catch (error) {
      setSubmitError(isAuthServiceError(error) ? error.message : UPDATE_FALLBACK_ERROR);
      setValues({ password: '', confirm: '' });
      setSubmitting(false);
      return;
    }

    // Contraseña cambiada: se cierra la sesión en todos los dispositivos, para
    // que quien tuviera una abierta con la contraseña anterior pierda el acceso.
    setFinishing(true);
    await signOut('global');
    const state: LoginRedirectState = { passwordUpdated: true };
    navigate('/login', { replace: true, state });
  };

  if (loading || finishing) {
    return <Spinner label={finishing ? 'Cerrando sesión…' : 'Comprobando enlace…'} className="justify-center py-12" />;
  }

  if (!recoveryMode || !user) {
    return (
      <>
        <p className="eyebrow">Recuperación</p>
        <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
          Enlace <span className="text-accent-strong">no válido</span>
        </h1>
        <Alert tone="warning" title="El enlace no es válido o ha caducado" className="mt-8">
          Para cambiar la contraseña hay que abrir el enlace del último correo de recuperación. Los enlaces caducan a los pocos minutos y solo sirven una vez.
        </Alert>
        <div className="mt-6">
          {user ? (
            // Sesión normal: no necesita recuperar nada, puede volver al panel.
            <ButtonLink to="/dashboard" size="lg" fullWidth leftIcon={LayoutDashboard}>
              Ir al panel
            </ButtonLink>
          ) : (
            <ButtonLink to="/forgot-password" size="lg" fullWidth leftIcon={Mail}>
              Pedir un enlace nuevo
            </ButtonLink>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <p className="eyebrow">Recuperación</p>
      <h1 className="mt-5 font-semiwide text-[2.2rem] font-semibold uppercase leading-[1] text-fg text-balance sm:text-[2.6rem]">
        Nueva <span className="text-accent-strong">contraseña</span>
      </h1>
      <p className="mt-4 text-[17px] leading-relaxed text-muted">
        Elige una contraseña nueva para <span className="text-fg">{user.email}</span>. Después tendrás que iniciar sesión con ella.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        <div>
          <PasswordInput
            id="reset-password"
            label="Nueva contraseña"
            autoComplete="new-password"
            icon={KeyRound}
            value={values.password}
            onChange={(e) => set('password', e.target.value)}
            error={errors.password}
          />
          <PasswordRequirements password={values.password} />
        </div>
        <PasswordInput
          id="reset-confirm"
          label="Repetir contraseña"
          autoComplete="new-password"
          icon={KeyRound}
          value={values.confirm}
          onChange={(e) => set('confirm', e.target.value)}
          error={errors.confirm}
        />

        {submitError && <Alert tone="danger">{submitError}</Alert>}

        <Button type="submit" size="lg" fullWidth leftIcon={Save} loading={submitting}>
          Guardar contraseña
        </Button>
      </form>
    </>
  );
}
