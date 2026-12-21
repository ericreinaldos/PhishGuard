# 4. Inicio y cierre de sesión

La página `/login` inicia sesión con Supabase Auth, y los botones «Cerrar sesión» la cierran de verdad.

## Archivos

| Archivo | Cambio |
|---|---|
| `frontend/src/services/authService.ts` | `login()` con `signInWithPassword` y `logout()` con `signOut`; traducción de errores común al login y al registro |
| `frontend/src/pages/LoginPage.tsx` | Muestra el error traducido. Si todo va bien, `GuestOnly` lleva a la página que se quería visitar o a `/dashboard` |
| `frontend/src/types/user.ts` | Se quita `remember` de `LoginCredentials` |
| `frontend/src/hooks/useLogout.ts` | Antes `useVisualLogout.ts`: ahora cierra la sesión de verdad |
| `AccountMenu.tsx`, `AppNavbar.tsx`, `SettingsPage.tsx` | Usan `useLogout` |

## Flujo

```text
 Inicio de sesión
 /login ─► signInWithPassword({ email, password })
             ├── correcto ──────────► GuestOnly: página que se quería visitar o /dashboard
             │                        (replace: «atrás» no vuelve al formulario)
             └── error ─────────────► aviso rojo + se vacía la contraseña

 Cierre de sesión
 «Cerrar sesión» ─► signOut({ scope: 'local' })
                      ├── borra la sesión del navegador (aunque no haya red)
                      └── ─► portada + aviso «Sesión cerrada»
```

## Mensajes

| Situación (código de Supabase) | Mensaje en pantalla |
|---|---|
| `invalid_credentials` | «Correo o contraseña incorrectos.» |
| `email_not_confirmed` | «Confirma tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.» |
| Sin conexión | El mismo mensaje que en el registro |
| `over_request_rate_limit` o HTTP 429 | «Demasiados intentos. Espera unos minutos y vuelve a intentarlo.» |
| Cualquier otro | «No se ha podido iniciar sesión. Inténtalo de nuevo más tarde.» |

## Decisiones de seguridad

- **Un único mensaje para correo o contraseña incorrectos.** Si la web dijera «este correo no existe», serviría para averiguar qué correos tienen cuenta (enumeración de usuarios), igual que en el registro.
- **El aviso de cuenta sin confirmar no permite enumerar.** Supabase comprueba primero la contraseña y solo después si la cuenta está confirmada. Ese mensaje solo lo ve quien ya conoce la contraseña.
- **La contraseña se borra del formulario tras cualquier error**, para que no quede escrita en pantalla.
- **Límite de intentos.** Supabase Auth limita las peticiones por IP, lo que frena los ataques de fuerza bruta. La web muestra un aviso genérico cuando salta el límite.
- **Cierre de sesión local.** `scope: 'local'` cierra la sesión solo en este navegador, que es lo que espera el usuario. `scope: 'global'` la cierra en todos sus dispositivos: se usa tras [cambiar la contraseña](06-recuperar-contrasena.md).

## «Recordarme en este dispositivo»

La casilla se ha quitado porque no hacía nada. La sesión se guarda en `localStorage` y dura hasta que el usuario la cierra, porque el token se renueva solo.

Mejora futura: implementarla de verdad, guardando la sesión en `sessionStorage` cuando no esté marcada, para que se pierda al cerrar el navegador en ordenadores compartidos.

## Rutas protegidas

Las páginas privadas, como `/dashboard`, exigen sesión: ver [Sesión en la web y rutas protegidas](05-sesion-rutas-protegidas.md).

## Prueba

1. Iniciar sesión con una cuenta confirmada → lleva a `/dashboard`.
2. Contraseña incorrecta → «Correo o contraseña incorrectos.»
3. Correo que no existe → **el mismo** mensaje.
4. «Cerrar sesión» → portada y aviso «Sesión cerrada».
