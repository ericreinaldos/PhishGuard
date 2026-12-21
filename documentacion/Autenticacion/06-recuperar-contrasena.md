# 6. Recuperar la contraseña

Un usuario que ha olvidado su contraseña puede pedir un enlace por correo y fijar una nueva.

## Archivos

| Archivo | Cambio |
|---|---|
| `src/services/authService.ts` | `requestPasswordReset()`, `updatePassword()` y `logout()` con alcance `local` o `global` |
| `src/context/AuthContext.tsx` | Modo recuperación (`recoveryMode`) |
| `src/routes/RequireAuth.tsx` | En modo recuperación, cualquier página privada lleva a `/reset-password` |
| `src/routes/AppRouter.tsx` | Rutas `/forgot-password` (solo sin sesión) y `/reset-password` |
| `src/pages/ForgotPasswordPage.tsx` | Nueva: pedir el enlace |
| `src/pages/ResetPasswordPage.tsx` | Nueva: fijar la contraseña nueva |
| `src/components/auth/PasswordRequirements.tsx` | Nuevo: lista de requisitos compartida con el registro |
| `src/pages/LoginPage.tsx` | Enlace «¿Olvidaste tu contraseña?» y aviso «Contraseña actualizada» |

## Flujo

```text
 /login ─► «¿Olvidaste tu contraseña?»
              v
 /forgot-password ─► resetPasswordForEmail(email, { redirectTo: <web> })
              └─► SIEMPRE: «Si el correo está registrado, te hemos enviado un enlace…»
              v
 Correo con enlace (caduca a los 10 minutos)
              v
 /auth/confirm ─► «Continuar» ─► verifyOtp ─► evento PASSWORD_RECOVERY
              │                                  └─► modo recuperación activado
              v
 /reset-password  (cualquier página privada redirige aquí)
              v
 Nueva contraseña × 2 (mismas reglas que el registro) ─► updateUser({ password })
              v
 signOut({ scope: 'global' }) ─► /login + «Contraseña actualizada…»
```

## Medidas de seguridad

| Medida | Qué evita |
|---|---|
| Mensaje neutro al pedir el enlace | Averiguar qué correos tienen cuenta (enumeración). Supabase tampoco revela nada: si el correo no existe, no envía nada y responde sin error |
| Redirect URLs limitadas en Supabase | Que un enlace manipulado lleve a una web falsa |
| El enlace caduca a los 10 minutos | Que un enlace antiguo encontrado en un correo sirva para entrar |
| Modo recuperación forzado | El enlace crea una sesión completa. Sin esta medida, quien intercepte el enlace entraría al panel sin cambiar la contraseña |
| Cierre de sesión **global** tras el cambio | Si alguien robó la contraseña y tenía una sesión abierta, pierde el acceso en todos los dispositivos (como máximo al caducar su token, 1 hora) |
| La nueva contraseña debe ser distinta | Reutilizar la contraseña comprometida |
| Mismas reglas que el registro, en el navegador y en Supabase | Contraseñas débiles |

### «Require current password when updating» y la recuperación

En el panel está activada la opción que exige la contraseña actual para cambiarla. Quien recupera la contraseña no la conoce, así que se comprobó en el código fuente del servidor de Supabase Auth (`internal/api/user.go`) cómo se comporta:

```go
if config.Security.UpdatePasswordRequireCurrentPassword {
    // ensure user is not in a password recovery flow
    if !session.IsRecovery() { ...exige current_password... }
}
```

Con una sesión de recuperación no se pide. La decisión la toma el servidor según el tipo de sesión, no el frontend. Por eso, aunque alguien activara a mano el modo recuperación con una sesión normal, el servidor seguiría exigiendo la contraseña actual.

## Casos de la página `/reset-password`

| Situación | Qué muestra |
|---|---|
| Llega desde el enlace válido | Formulario de nueva contraseña |
| Abierta a mano, sin enlace | «El enlace no es válido o ha caducado» + «Pedir un enlace nuevo» |
| Con una sesión normal | El aviso + enlace «Ir al panel» |

Un enlace caducado o ya usado (`otp_expired`) no llega a esta página: se detecta antes, en `/auth/confirm`, que muestra «El enlace no es válido, ya se ha usado o ha caducado» y el botón «Pedir un enlace nuevo». Ver [Plantillas de correo y confirmación](08-plantillas-y-auth-confirm.md).

## Prueba

1. Pedir el enlace con un correo real, abrirlo y pulsar «Continuar» → aparece el formulario.
2. Con el formulario abierto, ir a `/dashboard` → vuelve a `/reset-password`.
3. Poner la contraseña actual → «La nueva contraseña debe ser distinta de la anterior.»
4. Guardar una contraseña nueva → `/login` con el aviso verde; la nueva contraseña funciona.
5. Pedir un enlace con un correo que no existe → el mismo mensaje neutro.

Los correos se envían con Resend, sin el límite de 2 por hora del correo por defecto de Supabase: ver [Correo propio](07-correo-resend-spf-dkim-dmarc.md).
