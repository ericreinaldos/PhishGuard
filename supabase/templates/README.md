# Plantillas de correo de Supabase Auth

Correos de autenticación de PhishGuard, en español y con el diseño de la web
(tema oscuro, azul eléctrico). Se envían con nuestro SMTP propio (Resend) desde
`PhishGuard <no-reply@phishguard.org.es>`.

| Archivo | Plantilla en Supabase | Asunto |
|---|---|---|
| `confirmacion.html` | Confirm signup | Confirma tu cuenta de PhishGuard |
| `recuperacion.html` | Reset password | Restablece tu contraseña de PhishGuard |
| `cambio-email.html` | Change email address | Confirma el cambio de correo en PhishGuard |
| `magic-link.html` | Magic link | Tu enlace de acceso a PhishGuard |
| `aviso-contrasena-cambiada.html` | Security → Password changed | Tu contraseña de PhishGuard ha cambiado |
| `aviso-correo-cambiado.html` | Security → Email address changed | El correo de tu cuenta de PhishGuard ha cambiado |

Las cuatro primeras llevan un enlace de un solo uso. Las dos últimas son avisos
de seguridad y no llevan ninguno (ver [Avisos de seguridad](#avisos-de-seguridad)).

## Cómo funcionan los enlaces

Los enlaces **no usan `{{ .ConfirmationURL }}`**, que apunta a
`https://<proyecto>.supabase.co/auth/v1/verify?...`. Una herramienta antiphishing
no debe enseñar a pulsar enlaces de otro dominio. En su lugar apuntan a nuestra
web:

```
{{ .RedirectTo }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup
```

- `{{ .RedirectTo }}` es la dirección que manda la web al pedir el correo
  (`window.location.origin`): `http://localhost:5173` en local y
  `https://www.phishguard.org.es` en producción. Si esa dirección no está
  permitida en Redirect URLs, Supabase pone la Site URL en su lugar.
- La página `/auth/confirm` del frontend (`ConfirmEmailPage.tsx`) comprueba el
  enlace con `verifyOtp` cuando el usuario pulsa «Continuar» y lo lleva a su
  destino: `/reset-password`, `/dashboard` o `/settings`, según el `type`.
- Cada enlace sirve una vez. Uno caducado o ya usado muestra «El enlace no es
  válido, ya se ha usado o ha caducado» con un botón para pedir otro.

Cada correo con enlace da ejemplo de buenas prácticas: muestra la URL completa en texto,
sin enlaces ocultos, y avisa de la caducidad, de qué hacer si no lo pidió el
usuario y de que nunca pediremos la contraseña por correo.

## Avisos de seguridad

Informan de un cambio que ya se ha hecho. No hay nada que confirmar, así que **no
llevan botones ni enlaces**: piden escribir `phishguard.org.es` en el navegador.
«Tu contraseña ha cambiado, pulsa aquí» es un cebo clásico de phishing, y si los
avisos reales nunca llevan enlace, uno que lo lleve será sospechoso. Algunos
clientes de correo, como Gmail, pueden convertir el dominio en enlace por su cuenta.

| Aviso | Variables que usa | A quién llega |
|---|---|---|
| Password changed | `{{ .Email }}` | Al correo de la cuenta |
| Email address changed | `{{ .OldEmail }}` (anterior) y `{{ .Email }}` (nuevo) | Solo al correo **anterior** |

- En estos avisos no existen `{{ .NewEmail }}`, `{{ .TokenHash }}` ni
  `{{ .RedirectTo }}`.
- Tras un cambio de correo, «¿Olvidaste tu contraseña?» no sirve a quien recibe el
  aviso, porque el enlace llegaría al correo nuevo. Por eso el aviso remite a
  `soporte@phishguard.org.es`. **Ese buzón tiene que recibir correo antes de
  activar los avisos.**

## Ajustes previos en Supabase

En el panel del proyecto:

1. **Authentication → URL Configuration → Site URL:**
   `https://www.phishguard.org.es`, **sin barra final**. Con barra, los enlaces
   quedarían con `//auth/confirm`. Se usa el dominio con `www` porque es el que
   sirve la web: `phishguard.org.es` redirige a él.
2. **Authentication → URL Configuration → Redirect URLs.** Añadir estas dos
   direcciones **exactas, sin barra final**. Las que ya tienen `/**` no las
   cubren, porque ese patrón exige una `/` después del dominio.
   - `https://www.phishguard.org.es`
   - `http://localhost:5173`

   Si falta la de localhost, en local los enlaces llevarán a producción.
3. **Authentication → Sign In / Providers → Email → Email OTP Expiration:**
   `600` segundos. Los correos dicen «Este enlace caduca en 10 minutos». Si se
   cambia este valor, hay que cambiar también ese texto en las cuatro plantillas
   con enlace.
4. **Secure email change** activado, que es lo que hay por defecto. El correo
   de cambio de correo explica que llega a las dos direcciones.
5. **En Resend: seguimiento de clics desactivado** (Domains → phishguard.org.es
   → Click tracking off). Si está activado, Resend cambia cada enlace por uno de
   su dominio de seguimiento. Volveríamos a tener enlaces de otro dominio, y el
   token pasaría por Resend. El seguimiento de aperturas también conviene
   desactivarlo, porque añade una imagen invisible.

## Cómo pegarlas

Para cada plantilla de la tabla:

1. Supabase → **Authentication → Emails → Templates** → la pestaña de la plantilla
   (por ejemplo, *Confirm signup*). Los dos avisos están en la sección
   **Security**, y además hay que **activar** cada uno: Supabase solo envía los
   que están activados.
2. **Subject:** el asunto de la tabla.
3. **Message body:** borrar el contenido y pegar el archivo `.html` completo, de
   `<!DOCTYPE html>` a `</html>`.
4. **Save changes.**

Las variables `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .OldEmail }}`,
`{{ .TokenHash }}`, `{{ .RedirectTo }}` y `{{ .SiteURL }}` las rellena Supabase al enviar cada
correo. Hay que pegarlas tal cual, sin cambiar los espacios.

## Antes de usarlas en producción

Los enlaces nuevos llevan a `/auth/confirm`, que solo existe desde la rama
`feature/auth-supabase`. Esa rama tiene que estar desplegada antes de abrir el
registro en producción.

Cuando se añada el cambio de correo en Ajustes, `updateUser({ email })` tiene que
mandar `emailRedirectTo: window.location.origin`, igual que el registro y la
recuperación.

## Cómo probarlas

1. En local (`npm run dev`), registrarse con un correo propio y abrir el enlace
   del correo. La URL visible debe empezar por `http://localhost:5173/auth/confirm`.
2. Pedir «¿Olvidaste tu contraseña?», abrir el enlace y comprobar que lleva a
   «Nueva contraseña».
3. Volver a abrir el mismo enlace: debe salir «El enlace no es válido, ya se ha
   usado o ha caducado».
4. Terminar el cambio de contraseña del paso 2: debe llegar el aviso «Tu
   contraseña de PhishGuard ha cambiado». El aviso de cambio de correo se podrá
   probar cuando Ajustes permita cambiarlo.
5. Enviar un correo a `soporte@phishguard.org.es` desde una cuenta externa y
   comprobar que llega.
6. Revisar cómo se ven en Gmail (web y móvil) y en Outlook. En Outlook
   escritorio las esquinas salen rectas: es normal.
