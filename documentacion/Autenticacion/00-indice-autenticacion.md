# Autenticación de PhishGuard

Cómo se registran e inician sesión los usuarios de PhishGuard y qué medidas de seguridad protegen ese proceso.

## Arquitectura

```text
 Navegador (React en Vercel)
     |
     |  registro / login / sesión          datos (análisis, historial…)
     |  clave publishable                  token JWT del usuario
     v                                     v
 +---------------------------+       +---------------------------+
 |  Supabase Auth            |       |  FastAPI (backend)        |
 |  usuarios y contraseñas   |       |  valida el JWT            |
 +---------------------------+       +---------------------------+
     |  trigger handle_new_user             |  SQL (DATABASE_URL)
     v                                      v
 +--------------------------------------------------------------+
 |  Supabase PostgreSQL                                         |
 |  auth.users  ──►  public.profiles  (RLS sin políticas)        |
 +--------------------------------------------------------------+
```

Regla de diseño: **el navegador solo habla con Supabase para autenticarse**. Los datos se leen y escriben siempre a través de FastAPI.

| Pieza | Qué hace | Estado |
|---|---|---|
| Cliente de Supabase en el frontend | Conexión con Supabase Auth | ✅ |
| Configuración del panel de Supabase | URLs, confirmación de correo, contraseñas | ✅ |
| Registro | Alta de usuarios con confirmación por correo | ✅ |
| Inicio y cierre de sesión | Login con correo y contraseña | ✅ |
| Sesión en la web | Rutas protegidas y usuario conectado | ✅ |
| Recuperar contraseña | Enlace de restablecimiento por correo | ✅ |
| Correo propio | Envío desde `phishguard.org.es` vía Resend con SPF, DKIM y DMARC | ✅ |
| Postfix propio | Servidor SMTP en Proxmox con relay por Resend y OpenDKIM | ⬜ |
| Plantillas y enlaces propios | Correos en español; enlaces a `/auth/confirm` en nuestro dominio | ✅ |
| Avisos de seguridad | Correo al usuario si cambia su contraseña o su correo | ✅ |
| Buzón de soporte | `soporte@phishguard.org.es` con Cloudflare Email Routing | ✅ |
| 2FA (TOTP) | Segundo factor con app autenticadora | ⬜ |
| Anti-bots | Cloudflare Turnstile en registro y login | ⬜ |
| Backend | FastAPI valida el JWT del usuario | ⬜ |

## Documentos

1. [Cliente de Supabase Auth en el frontend](01-cliente-supabase.md)
2. [Configuración del panel de Supabase](02-configuracion-panel.md)
3. [Registro de usuarios](03-registro.md)
4. [Inicio y cierre de sesión](04-login-logout.md)
5. [Sesión en la web y rutas protegidas](05-sesion-rutas-protegidas.md)
6. [Recuperar la contraseña](06-recuperar-contrasena.md)
7. [Correo propio: Resend, SPF, DKIM y DMARC](07-correo-resend-spf-dkim-dmarc.md)
8. [Plantillas de correo y confirmación en /auth/confirm](08-plantillas-y-auth-confirm.md)
9. [Avisos de seguridad y buzón de soporte](09-avisos-seguridad-y-soporte.md)

## Rama de trabajo

Todo el trabajo de autenticación se hace en la rama `feature/auth-supabase`, creada desde `main`.

| Commit | Contenido |
|---|---|
| `713d7ed` | Cliente de Supabase Auth y variables de entorno |
| `fc41784` | Registro con Supabase Auth y mensaje neutro anti-enumeración |
| `4ac1fd9` | Inicio y cierre de sesión |
| `0c21b43` | Sesión en la web y rutas protegidas |
| `1befeb8` | Recuperar la contraseña |
| `c43d947` | Plantillas de correo en español y confirmación de enlaces en `/auth/confirm` |
| `1fb7b22` | Plantillas en español para avisos de seguridad |
