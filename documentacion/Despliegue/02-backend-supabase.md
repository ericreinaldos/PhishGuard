# Backend de PhishGuard (FastAPI)

API de PhishGuard. Es la **única** pieza que habla con la base de datos: el frontend llama a esta API y nunca se conecta directamente a Supabase, salvo para autenticarse (ver [Autenticación](../Autenticacion/00-indice-autenticacion.md)).

```text
 +-------------------------------+
 |  Frontend React               |
 |  localhost:5173               |
 |  www.phishguard.org.es        |
 +-------------------------------+
     |  HTTP + CORS
     v
 +-------------------------------+
 |  FastAPI                      |
 |  localhost:8000               |
 +-------------------------------+
     |  SQLAlchemy + psycopg 3
     |  Session pooler, puerto 5432
     v
 +-------------------------------+
 |  Supabase                     |
 |  PostgreSQL                   |
 +-------------------------------+
```

## Estructura

```
backend/
├── app/
│   ├── __init__.py
│   ├── config.py      # Settings: lee las variables del .env (pydantic-settings)
│   ├── database.py    # engine de SQLAlchemy (pool y pre-ping)
│   └── main.py        # app FastAPI, CORS y endpoints
├── requirements.txt
├── .env.example       # plantilla sin valores reales
└── .env               # valores reales (NO se sube a git)
```

## Puesta en marcha en local

```powershell
cd backend
python -m venv .venv            # solo la primera vez
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

La API queda en `http://localhost:8000` y la documentación automática (Swagger) en `http://localhost:8000/docs`.

> Uvicorn con `--reload` no relee el `.env`. Si cambias una variable, para con **Ctrl + C** y vuelve a arrancar.

## Variables de entorno (`.env`)

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL de Supabase |
| `SUPABASE_URL` | URL del proyecto de Supabase |
| `SUPABASE_JWKS_URL` | Claves públicas para validar tokens de Supabase Auth (futuro) |
| `SUPABASE_SECRET_KEY` | Clave secreta del proyecto. Solo backend, nunca frontend |

Formato de `DATABASE_URL`:

```
postgresql+psycopg://postgres.<ref-proyecto>:<CONTRASEÑA>@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
```

- Se obtiene en Supabase → **Connect** → **Direct (Connection string)** → **Session pooler** → Type **URI**.
- Hay que cambiar `postgresql://` por `postgresql+psycopg://` (driver psycopg 3 para SQLAlchemy).
- Si la contraseña tiene símbolos (`@ # / : ? &`, espacios…), se codifican para URL: `@` → `%40`, `#` → `%23`.
- Se usa el **Session pooler** porque la conexión directa de Supabase es solo IPv6 y nuestras redes son IPv4. El modo sesión (puerto 5432) es el adecuado para un servidor que está siempre encendido.

`.env`, `.venv/` y `__pycache__/` están en `.gitignore`. Los secretos nunca entran en el código ni en el repositorio.

---

## Paso 1 — Revisión inicial

Antes de tocar nada se revisó qué había:

- `main.py` solo tenía `GET /health`.
- `config.py` ya leía las variables del `.env`, pero nadie lo usaba.
- No había driver de PostgreSQL en `requirements.txt`.
- El frontend ya tenía un módulo único de configuración (`src/services/apiClient.ts`) con `VITE_API_URL`, y ninguna dependencia de Supabase.

## Paso 2 — Conexión con Supabase

Cambios:

- `requirements.txt`: `SQLAlchemy==2.1.9` y `psycopg[binary]==3.3.9`.
- `app/database.py` (nuevo): crea el `engine` con
  - `pool_pre_ping=True`: comprueba la conexión antes de usarla y evita fallos cuando el pooler cierra conexiones inactivas;
  - `pool_size=5`, `max_overflow=2`: pocas conexiones, porque el pooler en modo sesión del plan gratuito tiene un límite bajo.
- `app/main.py`: nuevo `GET /api/health/db`, definido con `def` (el engine es síncrono, FastAPI lo ejecuta en un hilo aparte). Ejecuta `SELECT 1`.

| Endpoint | Si va bien | Si falla |
|---|---|---|
| `GET /health` | `200 {"status":"ok","service":"PhishGuard API"}` | la API está caída |
| `GET /api/health/db` | `200 {"status":"ok","database":"ok"}` | `503 {"detail":"Base de datos no disponible"}` |

- Si falla, el error real solo se escribe en el log del servidor. Al cliente le llega un mensaje genérico: así nunca se filtra la connection string ni detalles internos.
- Tener dos health checks permite distinguir **«la API está caída»** de **«la API funciona pero no llega a la base de datos»**.
- `/health` se dejó como estaba; todo lo nuevo va bajo el prefijo `/api`.

### Incidencia: proyecto de Supabase pausado

La primera prueba devolvió 503 con el error del pooler `tenant/user postgres.<ref> not found`. La URL era correcta: **el proyecto estaba pausado**. Supabase pausa los proyectos gratuitos tras unos días sin actividad, y mientras está pausado el pooler no lo reconoce. Al reanudarlo (estado **Healthy**), `/api/health/db` devolvió 200.

> Antes de una demo, entrar en el panel de Supabase y comprobar que el proyecto está en **Healthy**.

Commit: `cc1066c feat: add FastAPI backend connected to Supabase PostgreSQL` (rama `feature/backend-supabase`).

## Paso 3 — CORS

El navegador bloquea por defecto que una web lea respuestas de otro dominio. Con CORS, el backend declara qué webs pueden llamarle. Configuración en `app/main.py` (`CORSMiddleware`):

| Opción | Valor | Motivo |
|---|---|---|
| Orígenes | `https://www.phishguard.org.es`, `https://phishguard.org.es`, `http://localhost:5173` | solo nuestras webs, nunca `*` |
| Métodos | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` | `OPTIONS` para las peticiones previas (preflight) |
| Cabeceras | `Authorization`, `Content-Type` | `Authorization` para el futuro token de Supabase Auth |
| `allow_credentials` | `False` | la autenticación irá por cabecera, no por cookies |

Los orígenes van fijos en el código (`ALLOWED_ORIGINS`) porque son públicos y no cambian entre entornos.

Pruebas:

| Petición | Resultado |
|---|---|
| GET desde `http://localhost:5173` | 200 con `access-control-allow-origin` |
| GET desde `https://www.phishguard.org.es` | 200 con `access-control-allow-origin` |
| GET desde `https://phishguard.org.es` | 200 con `access-control-allow-origin` |
| GET desde `https://evil.example` | 200 **sin** `access-control-allow-origin` |
| Preflight POST + `Authorization` desde localhost | 200 con métodos y cabeceras permitidos |
| Preflight desde `https://evil.example` | 400 `Disallowed CORS origin` |

Para explicarlo ante el tribunal:

- El GET desde un origen ajeno devuelve 200 porque el servidor responde igualmente, pero **sin** la cabecera, así que el navegador no deja que la página atacante lea la respuesta.
- CORS lo aplica el navegador: **no impide** llamadas desde `curl` o desde otro servidor. Para eso hace falta autenticación.
- En la preflight aparecen también `Accept`, `Accept-Language` y `Content-Language`: Starlette las añade siempre porque el estándar CORS las considera seguras.

## Paso 4 — El frontend llama al backend

Solo se tocó el frontend:

| Archivo | Cambio |
|---|---|
| `src/services/apiClient.ts` | Único módulo de configuración: lee `VITE_API_URL`, quita la `/` final, avisa si falta. Añade `apiGet<T>(path)` y `ApiError` |
| `src/services/healthService.ts` (nuevo) | `checkDatabaseHealth()` → llama a `/health/db` |
| `src/main.tsx` | Llamada de prueba dentro de `if (import.meta.env.DEV)`, fuera de React (sin duplicados por StrictMode). No aparece en el build de producción |
| `.env.example` | Comentario actualizado |

`ApiError` distingue dos fallos:

| Código | Significado |
|---|---|
| `0` | El backend no responde (apagado, sin red) |
| `503`, etc. | El backend respondió con error (p. ej. no llega a la base de datos) |

### `frontend/.env`

Copiar `.env.example` (ignorado por git):

```
VITE_API_URL=http://localhost:8000/api
```

Vite solo lee el `.env` al arrancar: si se cambia, reiniciar `npm run dev`.

### Arrancar todo en local (dos terminales)

```powershell
# Terminal 1 — backend
cd backend
.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

```powershell
# Terminal 2 — frontend
cd frontend
npm run dev
```

Abrir `http://localhost:5173` → **F12**:

- **Consola**: `[api] Backend y base de datos OK`
- **Red**: petición `health/db` con estado **200** y cabecera `access-control-allow-origin: http://localhost:5173`

Con el backend apagado, la consola muestra `[api] Fallo en /health/db: ApiError: No se pudo contactar con el backend`. `npm run build` compila sin errores.

### Variables en Vercel

- **`VITE_API_URL`: todavía no.** La llamada de prueba solo existe en desarrollo y aún no hay backend público.
- **Cuando exista `api.phishguard.org.es`**: Settings → Environment Variables → Production → `VITE_API_URL=https://api.phishguard.org.es/api`, y **volver a desplegar** (Vite incrusta la variable al compilar).
- **Supabase Auth**: en Vercel **sí** van `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Son públicas por diseño: toda variable `VITE_` acaba en el JavaScript que descarga el navegador.
- **Nunca** poner en Vercel la clave **secret** de Supabase (`SUPABASE_SECRET_KEY`) ni `DATABASE_URL`: son secretos y solo van en el backend.
- Los despliegues Preview (`*.vercel.app`) no están en la lista de CORS.

## Seguridad: nota sobre RLS

El backend se conecta como usuario `postgres`, que **se salta las políticas RLS** de Supabase. Cuando el backend lea o escriba datos reales, el control de acceso dependerá del propio backend (validar el token del usuario y filtrar por su id), no de las reglas RLS.

## Pendiente

- Publicar el backend en `api.phishguard.org.es` (Proxmox con Cloudflare Tunnel, o Render).
- Endpoints reales: análisis de mensajes y autenticación.
- Siguiente paso de autenticación: `GET /api/me` en el backend. Valida el JWT de Supabase Auth con `SUPABASE_JWKS_URL`, lee el rol de `profiles` y lo devuelve. El frontend envolverá `/admin` en un `<RequireRole role="admin">` (ver `frontend/src/routes/AppRouter.tsx`) y los endpoints de administración repetirán la comprobación. Hasta entonces, `/admin` la ve cualquier usuario con sesión y solo muestra datos ficticios.
- Mejora futura: casilla «Recordarme en este dispositivo» real en el login. Sin marcar, guardar la sesión de Supabase en `sessionStorage` (se pierde al cerrar el navegador; útil en ordenadores compartidos) en vez de `localStorage`, con un almacenamiento propio en `frontend/src/lib/supabase.ts`. Se quitó en el paso 3 de la autenticación porque no hacía nada.
