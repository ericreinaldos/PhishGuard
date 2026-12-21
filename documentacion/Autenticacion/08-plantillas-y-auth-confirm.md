# 8. Plantillas de correo y confirmación en `/auth/confirm`

Los correos de autenticación están en español, con el diseño de PhishGuard, y sus enlaces llevan a nuestro dominio, no al de Supabase.

## Archivos

| Archivo | Qué es |
|---|---|
| `supabase/templates/confirmacion.html` | Confirm sign up |
| `supabase/templates/recuperacion.html` | Reset password |
| `supabase/templates/cambio-email.html` | Change email address |
| `supabase/templates/magic-link.html` | Magic link or OTP |
| `supabase/templates/README.md` | Cómo pegarlas en Supabase y qué ajustes requieren |
| `frontend/src/pages/ConfirmEmailPage.tsx` | Nueva página `/auth/confirm` |
| `frontend/src/services/authService.ts` | `redirectTo` = origen de la web, `confirmEmailLink()` y error `otp_expired` |
| `frontend/src/routes/AppRouter.tsx` | Ruta `/auth/confirm` |

| Plantilla en Supabase | Asunto |
|---|---|
| Confirm sign up | Confirma tu cuenta de PhishGuard |
| Reset password | Restablece tu contraseña de PhishGuard |
| Change email address | Confirma el cambio de correo en PhishGuard |
| Magic link or OTP | Tu enlace de acceso a PhishGuard |

## Un correo que da ejemplo contra el phishing

Una herramienta antiphishing no puede mandar correos que se parezcan al phishing. Por eso las plantillas:

- **No esconden enlaces.** Debajo del botón aparece la URL completa, y el botón y el texto llevan exactamente al mismo sitio.
- **No usan otros dominios.** El enlace es de `phishguard.org.es` (o `localhost` en desarrollo), nunca de `supabase.co`.
- **No esconden texto** (sin texto oculto de vista previa, una técnica habitual del phishing).
- Avisan de que el enlace **caduca en 10 minutos y solo se puede usar una vez**.
- Recuerdan que **PhishGuard nunca pedirá tu contraseña por correo** y que, ante la duda, se entre escribiendo `phishguard.org.es` en el navegador.
- Sin JavaScript, sin fuentes externas, sin seguimiento de clics ni píxeles de apertura (desactivados en Resend).

Técnica: HTML de email con tablas y estilos en línea, compatible con Gmail y Outlook, declarado como tema oscuro.

## Cómo funciona el enlace

```text
Antes:  https://<proyecto>.supabase.co/auth/v1/verify?token=…   ← dominio ajeno
Ahora:  {{ .RedirectTo }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup

 Correo ─► /auth/confirm?token_hash=…&type=…
              │  1. quita el token de la barra de direcciones (lo guarda en el
              │     estado del historial de la pestaña, por si se recarga)
              │  2. botón «Continuar»
              v
           verifyOtp({ token_hash, type }) ─► Supabase comprueba y abre la sesión
              v
           destino FIJO según el type
              ├── signup / magiclink ─► /dashboard
              ├── recovery ──────────► /reset-password (modo recuperación)
              └── email_change ──────► /settings
```

- **`{{ .RedirectTo }}`** es el origen de la web que pidió el correo (`http://localhost:5173` o `https://www.phishguard.org.es`), siempre que esté en la lista de Redirect URLs; si no, la Site URL. Así el mismo correo funciona en desarrollo y en producción.
- **Botón «Continuar» en vez de comprobar al abrir.** Filtros como Safe Links de Outlook abren los enlaces automáticamente antes que la persona. Si la página gastara el token al cargarse, el usuario recibiría «enlace caducado».
- **Destino fijo según el tipo.** No se lee ninguna ruta de la URL, así que no se puede forzar una redirección a una web externa (*open redirect*).
- **Solo cuatro tipos válidos** (`signup`, `recovery`, `email_change`, `magiclink`). Cualquier otro (`type=admin`, caracteres raros…) muestra el aviso de enlace no válido sin llamar a Supabase.

## Enlaces usados o caducados

Un enlace se puede usar una sola vez: al usarlo, Supabase borra el token. Para Supabase, «usado» y «caducado» son lo mismo (`otp_expired`), y la web muestra:

> «El enlace no es válido, ya se ha usado o ha caducado.»

con un botón según el tipo: pedir otro enlace de recuperación, volver a registrarse (Supabase reenvía la confirmación), iniciar sesión o ir a Ajustes.

## Ajustes necesarios en los paneles

| Panel | Ajuste |
|---|---|
| Supabase → URL Configuration → Site URL | `https://www.phishguard.org.es` (sin barra final) |
| Supabase → URL Configuration → Redirect URLs | `http://localhost:5173`, `https://www.phishguard.org.es` (exactas) y sus variantes `/**` |
| Supabase → Email → Email OTP Expiration | `600` (coincide con los «10 minutos» del texto) |
| Supabase → Emails → Templates | Las 4 plantillas con sus asuntos |
| Resend → dominio | Click tracking y open tracking desactivados |

La web de producción sirve desde `www` (el dominio raíz redirige allí), por eso la Site URL y la Redirect URL exacta usan `www`.

## Pruebas (17/12/2026)

| # | Prueba | Resultado |
|---|---|---|
| 1 | Registro con un alias de Gmail | ✅ Mensaje neutro |
| 2 | Correo recibido | ✅ De `PhishGuard <no-reply@phishguard.org.es>`, en español, con logo y URL de `localhost:5173/auth/confirm` |
| 3 | Botón del correo → «Continuar» | ✅ Cuenta confirmada → dashboard |
| 4 | Mismo enlace otra vez | ✅ «El enlace no es válido, ya se ha usado o ha caducado» + «Volver a registrarme»; el token desaparece de la barra de direcciones |
| 5 | Recuperar contraseña por el enlace nuevo | ✅ Formulario → contraseña cambiada → login con la nueva |
