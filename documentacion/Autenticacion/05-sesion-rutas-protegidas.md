# 5. Sesión en la web y rutas protegidas

La web sabe en todo momento si hay un usuario conectado, protege las páginas privadas y muestra los datos reales del usuario.

## Archivos

| Archivo | Qué hace |
|---|---|
| `src/context/AuthContext.tsx` | `AuthProvider`: recupera la sesión al arrancar y escucha sus cambios |
| `src/hooks/useAuth.ts` | `useAuth()` y `useCurrentUser()`: acceso al usuario desde cualquier componente |
| `src/routes/RequireAuth.tsx` | Protege las páginas privadas |
| `src/routes/GuestOnly.tsx` | Saca de `/login` y `/register` a quien ya tiene sesión |
| `src/routes/AuthLoading.tsx` | Pantalla «Comprobando sesión…» |
| `src/utils/safeRedirect.ts` | Valida la ruta de vuelta tras el login (anti open redirect) |
| `AppRouter.tsx`, `App.tsx` | Conectan todo lo anterior |
| `AccountMenu.tsx`, `AppNavbar.tsx`, `SettingsPage.tsx` | Nombre, correo y fecha de alta reales |
| `src/data/demoUser.ts` | Borrado: era el usuario de ejemplo |

## Cómo se decide qué ve cada visitante

```text
                         ¿Sesión restaurándose?
                          │ sí ─► «Comprobando sesión…» (sin redirigir)
                          │ no
             ┌────────────┴────────────┐
       Página privada            /login o /register
   (dashboard, analyzer,               │
    results, history,          ¿hay sesión?
    settings, admin)            ├─ sí ─► ruta guardada (validada) o /dashboard
          │                     └─ no ─► muestra el formulario
     ¿hay sesión?
      ├─ sí ─► muestra la página
      └─ no ─► /login, recordando a dónde quería ir
```

## Medidas de seguridad

### Redirección segura tras el login

Al mandar a alguien a `/login`, la web recuerda a qué página quería ir para devolverlo allí. Si esa ruta no se validara, un atacante podría preparar un enlace que, tras el login, llevara a una web falsa idéntica a PhishGuard (*open redirect*), una técnica muy usada en phishing.

- La ruta viaja en el estado interno del router, no en la URL, así que no se puede fabricar con un enlace.
- Aun así, `safeRedirect()` solo acepta rutas internas. Probado con 15 casos:

| Entrada | Resultado |
|---|---|
| `/history`, `/results?id=3#x` | ✅ se acepta |
| `https://evil.com` | ❌ → `/dashboard` |
| `//evil.com`, `/\evil.com`, `/<tab>/evil.com` | ❌ → `/dashboard` |
| `javascript:…` | ❌ → `/dashboard` |
| `/login`, `/register` | ❌ → `/dashboard` (evita bucles) |

### Sesión caducada o cerrada en otra pestaña

```text
Cierre voluntario («Cerrar sesión»)   ─► portada + «Sesión cerrada»
Cierre no voluntario (caduca, o se    ─► /login + «Tu sesión ha caducado.
cierra en otra pestaña)                     Inicia sesión de nuevo.»
```

### Sin parpadeos al recargar

Mientras Supabase restaura la sesión guardada se muestra «Comprobando sesión…». Así, un usuario conectado que recarga la página no es expulsado a `/login` por error.

## Roles: la protección real está en el backend

Proteger una ruta en el frontend solo cambia lo que se ve: cualquiera puede modificar el JavaScript en su navegador. La seguridad real llegará cuando FastAPI compruebe el token y el rol antes de devolver datos.

```text
Hoy                                   Siguiente paso
/admin visible para cualquier         GET /api/me (con el JWT)
usuario con sesión, con datos         FastAPI valida el JWT, lee profiles.role
ficticios y aviso de demostración     y lo devuelve; RequireRole oculta /admin
                                      y cada endpoint de admin repite la comprobación
```

| Vía para hacerse admin | Por qué no funciona |
|---|---|
| Editar su `user_metadata` | El rol no se guarda ahí (el usuario puede modificar su propio metadata) |
| Escribir en `profiles` desde el navegador | Data API desactivada y RLS sin políticas |
| Modificar el JavaScript para ver `/admin` | Verá la pantalla, pero el backend le negará los datos |

Por defecto todo usuario es `USER` (**mínimo privilegio**). Solo quien tiene acceso directo a la base de datos puede nombrar a un admin:

```sql
update public.profiles set role = 'ADMIN'
where id = (select id from auth.users where email = 'correo@ejemplo.com');
```

## Decisiones

- **`/analyzer` es privado.** Cada análisis consumirá cuota de VirusTotal y de la IA; si fuera público, un bot podría agotarla. Se podrá abrir más adelante con Cloudflare Turnstile y límite de peticiones.
- **Dentro de `onAuthStateChange` solo se actualiza el estado.** Llamar a otras funciones de Supabase dentro de ese evento puede bloquear la librería.

## Prueba

1. Sin sesión, abrir `/history` → `/login`; tras iniciar sesión → vuelve a `/history`.
2. Con sesión, recargar `/dashboard` → «Comprobando sesión…» un instante, sin salto a `/login`.
3. Con sesión, abrir `/login` o `/register` → `/dashboard`.
4. Dos pestañas, cerrar sesión en una → la otra va a `/login` con «Tu sesión ha caducado».
5. «Cerrar sesión» → portada con «Sesión cerrada».
6. Menú de cuenta y Ajustes → nombre y correo reales.
