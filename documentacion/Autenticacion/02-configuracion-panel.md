# 2. Configuración del panel de Supabase

Ajustes hechos a mano en el panel de Supabase, en la sección **Authentication**. No dependen del código, pero sin ellos el registro no es seguro.

## URL Configuration

| Opción | Valor | Por qué |
|---|---|---|
| Site URL | `https://www.phishguard.org.es` (sin barra final) | Dirección a la que vuelve el usuario desde los correos si no se indica otra. Con `www`, porque el dominio raíz redirige ahí |
| Redirect URLs | `http://localhost:5173` y `http://localhost:5173/**` | Desarrollo local |
| | `https://www.phishguard.org.es` y `https://www.phishguard.org.es/**` | Producción |
| | `https://phishguard.org.es/**` | Producción: el dominio raíz, que redirige a `www` |

Las direcciones exactas, sin barra final, son las que manda la web al pedir un correo. El patrón `/**` no las cubre, porque exige una `/` después del dominio.

Supabase solo devuelve al usuario a direcciones de esta lista. Así se evita que un enlace de confirmación manipulado lleve a una web falsa (*open redirect*), algo muy usado en campañas de phishing.

## Sign In / Providers

```text
User Signups
├── Allow new users to sign up ............ ✅ activado
├── Allow manual linking .................. ❌ desactivado
├── Allow anonymous sign-ins .............. ❌ desactivado
└── Confirm email ......................... ✅ activado
```

- **Confirm email**: nadie entra sin demostrar que el correo es suyo.
- **Anonymous sign-ins** y **manual linking** desactivados: menos formas de entrar, menos superficie de ataque.

## Proveedor Email

| Opción | Valor | Por qué |
|---|---|---|
| Secure email change | ✅ | Cambiar el correo exige confirmarlo en el antiguo y en el nuevo |
| Secure password change | ✅ | Para cambiar la contraseña hay que haber iniciado sesión hace poco |
| Require current password when updating | ✅ | Una sesión robada no basta para cambiar la contraseña |
| Minimum password length | 8 | Mínimo recomendado |
| Password requirements | Minúsculas, mayúsculas y dígitos | Las mismas reglas que comprueba el formulario de registro |
| Magic links and email OTP | ✅ | Necesario para el código de verificación |
| Email OTP expiration | 600 s | Los enlaces y códigos caducan a los 10 minutos |
| Email OTP length | 8 dígitos | Más dígitos, más difícil de adivinar |
| Prevent use of leaked passwords | ❌ | Solo disponible en el plan Pro. Mejora futura |

## Validación en dos capas

```text
Formulario (navegador)          Supabase Auth (servidor)
  8 caracteres                    8 caracteres
  mayúsculas y minúsculas   ──►   mayúsculas y minúsculas
  un número                       un número
  └─ comodidad del usuario        └─ la regla que de verdad se aplica
```

La validación del navegador se puede saltar. La que cuenta es la del servidor, y por eso las dos tienen las mismas reglas.

## El correo

El servidor de correo que trae Supabase por defecto solo envía a los miembros del equipo del proyecto y como máximo 2 correos por hora. Sirve para probar, no para usuarios reales. Por eso PhishGuard usa un SMTP propio con Resend: ver [Correo propio](07-correo-resend-spf-dkim-dmarc.md).
