# 3. Registro de usuarios

La página `/register` crea cuentas reales en Supabase Auth, con confirmación por correo.

## Archivos

| Archivo | Cambio |
|---|---|
| `frontend/src/services/authService.ts` | `register()` llama a `supabase.auth.signUp` y traduce los errores |
| `frontend/src/pages/RegisterPage.tsx` | Muestra el mensaje neutro o el error traducido |

## Flujo

```text
 1. Formulario /register
    nombre · correo · contraseña · repetir · aceptar términos
        |  validación en el navegador (si falla, no se envía nada)
        v
 2. supabase.auth.signUp({ email, password,
                           options: { data: { name },
                                      emailRedirectTo: <web> } })
        v
 3. Supabase Auth
    ├── guarda la contraseña como hash (nunca en claro)
    ├── crea el usuario en auth.users como "pendiente de confirmar"
    └── envía un correo con el enlace de confirmación
        v
 4. Trigger handle_new_user
    └── crea la fila en public.profiles con el nombre
        v
 5. La web muestra siempre:
    "Si el correo es válido, te hemos enviado un enlace para confirmar la cuenta."
        v
 6. El usuario pulsa el enlace ─► /auth/confirm ─► botón «Continuar»
    ─► cuenta confirmada ─► /dashboard, con la sesión ya iniciada
```

## Mensaje neutro: protección contra la enumeración de usuarios

Si la web respondiera «este correo ya está registrado», cualquiera podría usar el formulario para averiguar quién tiene cuenta en PhishGuard. Esto se llama **enumeración de usuarios**. Con esa lista un atacante podría:

- enviar **phishing dirigido** («Tu cuenta de PhishGuard ha sido bloqueada…»), mucho más creíble si la víctima sí tiene cuenta;
- probar contraseñas filtradas de otras webs solo contra cuentas que sabe que existen (**credential stuffing**).

Por eso la respuesta es idéntica exista o no la cuenta, así que un atacante no aprende nada. Es la recomendación de OWASP.

Detalles que refuerzan esta medida:

- Con la confirmación activada, Supabase devuelve un usuario ficticio si el correo ya existía, en vez de un error.
- Si aun así llega el error `user_already_exists`, se trata como un registro correcto.
- El aviso es azul (`info`), no verde (`success`), para no dar a entender que se ha creado una cuenta.

## Errores

Nunca se muestra el mensaje original de Supabase, ni se escribe nada en la consola.

| Situación | Mensaje en pantalla |
|---|---|
| Sin conexión | «No se ha podido conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.» |
| `weak_password` | «La contraseña es demasiado débil. Prueba con una más larga o más difícil de adivinar.» |
| `over_email_send_rate_limit`, `over_request_rate_limit` o HTTP 429 | «Demasiados intentos. Espera unos minutos y vuelve a intentarlo.» |
| `email_address_invalid` | «Introduce un correo electrónico válido.» |
| Cualquier otro | «No se ha podido crear la cuenta. Inténtalo de nuevo más tarde.» |
| `user_already_exists` | Mensaje neutro (como un registro correcto) |

Otras medidas:

- Tras enviar el formulario se vacían los campos de contraseña.
- La contraseña nunca se guarda en nuestra base de datos ni pasa por nuestro backend.

## Prueba

1. `npm run dev` en `frontend/` y abrir `http://localhost:5173/register`.
2. Registrarse con cualquier correo propio (los envía Resend: ver [Correo propio](07-correo-resend-spf-dkim-dmarc.md)).
3. Comprobar que aparece el aviso azul.
4. Abrir el correo, pulsar el enlace de confirmación y, en `/auth/confirm`, pulsar «Continuar» → lleva a `/dashboard`.
5. En Supabase:
   - **Authentication → Users**: el usuario aparece confirmado.
   - **Table Editor → profiles**: hay una fila con el nombre.
