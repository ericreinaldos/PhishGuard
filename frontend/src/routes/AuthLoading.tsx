import { Spinner } from '@/components/ui/Spinner';

/** Pantalla breve mientras se recupera la sesión guardada, antes de decidir si redirigir. */
export function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label="Comprobando sesión…" />
    </div>
  );
}
