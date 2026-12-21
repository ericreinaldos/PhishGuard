# 1. Cliente de Supabase Auth en el frontend

Primer paso: preparar la conexión entre el frontend (React + Vite) y Supabase Auth. Al terminar este paso la web no cambia; solo queda lista la conexión que usarán el registro y el login.

## Archivos

| Archivo | Cambio |
|---|---|
| `frontend/package.json` y `package-lock.json` | Nueva dependencia `@supabase/supabase-js` |
| `frontend/.env.example` | Plantilla con las dos variables nuevas, sin valores |
| `frontend/src/vite-env.d.ts` | TypeScript conoce las variables nuevas |
| `frontend/src/lib/supabase.ts` | Cliente único de Supabase para toda la app |
| `frontend/.env` | Valores reales. **No se sube a Git** |

## Variables de entorno

```dotenv
# Supabase Auth: usa SOLO la clave publishable (sb_publishable_...), nunca la secret.
VITE_SUPABASE_URL=https://<proyecto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Se obtienen en Supabase → Project Settings → API Keys.

El frontend y el backend tienen archivos `.env` distintos:

```text
PhishGuard/
├── backend/.env    SUPABASE_SECRET_KEY, DATABASE_URL…   ⚠️ secretos, solo en el servidor
└── frontend/.env   VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY   visibles en el navegador
```

En Vite, todo lo que empieza por `VITE_` se incluye en el JavaScript que descarga cualquier visitante. Por eso en `frontend/.env` **nunca** se pone la clave secret ni la cadena de conexión de la base de datos.

`frontend/.env` está excluido por la regla `.env` de `frontend/.gitignore`:

```text
$ git check-ignore -v frontend/.env
frontend/.gitignore:6:.env	frontend/.env
```

## El cliente: `frontend/src/lib/supabase.ts`

```ts
export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,     // la sesión sobrevive a recargar la página
    autoRefreshToken: true,   // renueva el token antes de que caduque
    detectSessionInUrl: true, // lee la sesión al volver desde un enlace del correo
  },
});
```

Si falta alguna de las dos variables, el cliente se detiene al arrancar con un mensaje que indica cuál falta, en lugar de fallar más tarde de forma confusa.

## Por qué la clave publishable puede estar en el navegador

```text
Clave publishable ──► Supabase Auth   ✅ registrarse, iniciar sesión
                  ──► Tablas (datos)  ❌ Data API desactivada + RLS sin políticas
```

La clave publishable es pública por diseño: cualquiera puede verla con las herramientas del navegador. Aun así no da acceso a ningún dato:

- La **Data API** de Supabase está desactivada, así que las tablas no se exponen por HTTP.
- Todas las tablas tienen **RLS activado sin políticas**, así que cualquier acceso directo se deniega.

La clave **secret** sí salta esos controles. Por eso vive solo en `backend/.env`.

## Comprobación

```powershell
cd frontend
npm run typecheck   # tsc -b, debe terminar sin errores
```

## Despliegue en Vercel

Antes de fusionar la rama en `main` hay que añadir `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Vercel → Settings → Environment Variables. Si faltan, la web entera arranca en blanco, porque el cliente se carga al iniciar la aplicación.
