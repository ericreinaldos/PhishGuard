import { Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/layouts/PublicLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AppLayout } from '@/layouts/AppLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { ConfirmEmailPage } from '@/pages/ConfirmEmailPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AnalyzerPage } from '@/pages/AnalyzerPage';
import { ResultsPage } from '@/pages/ResultsPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AdminPage } from '@/pages/AdminPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RequireAuth } from './RequireAuth';
import { GuestOnly } from './GuestOnly';

/**
 * Mapa de rutas.
 *   - <GuestOnly>: login, registro y "¿Olvidaste tu contraseña?"; con sesión
 *     redirigen al panel.
 *   - /reset-password: fuera de <GuestOnly>, porque el enlace de recuperación
 *     crea una sesión y esa redirección la dejaría inaccesible.
 *   - /auth/confirm: destino de los enlaces de los correos de Supabase; también
 *     fuera de <GuestOnly> y <RequireAuth>, porque funciona con o sin sesión.
 *   - <RequireAuth>: toda la zona de AppLayout exige sesión (y, en modo
 *     recuperación, manda a /reset-password).
 *
 * /admin: por ahora la ve cualquier usuario con sesión (datos ficticios).
 * Cuando el backend exponga GET /api/me con el rol de `profiles`, irá envuelta
 * en un <RequireRole role="admin">, y los endpoints de administración del
 * backend repetirán esa comprobación, que es la que protege de verdad.
 */
export function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
      </Route>

      <Route element={<GuestOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="auth/confirm" element={<ConfirmEmailPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="analyzer" element={<AnalyzerPage />} />
          <Route path="results" element={<ResultsPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
