# Despliegue de PhishGuard

Documentación de cómo está publicada PhishGuard y cómo se conectan sus piezas.

## Arquitectura actual

```text
 Navegador
     |  HTTPS
     v
 phishguard.org.es  (DNS en Cloudflare)
     |  redireccion 308
     v
 www.phishguard.org.es
     |
     v
 +---------------------------+
 |  Vercel                   |
 |  Frontend React + Vite    |
 +---------------------------+
     |  fetch (VITE_API_URL)
     v
 +---------------------------+
 |  FastAPI                  |
 |  Backend                  |
 +---------------------------+
     |  SQL (Session pooler)
     v
 +---------------------------+
 |  Supabase                 |
 |  PostgreSQL               |
 +---------------------------+
```

| Pieza | Dónde | Estado |
|---|---|---|
| Dominio `phishguard.org.es` | Registrado en IONOS | ✅ |
| DNS | Cloudflare (plan Free) | ✅ |
| Frontend | Vercel (proyecto `phish-guard`) | ✅ en `www.phishguard.org.es` |
| Backend | FastAPI (local, pendiente de publicar en `api.phishguard.org.es`) | 🟡 |
| Base de datos | Supabase (PostgreSQL, eu-west-1) | ✅ conectada al backend |

Regla de diseño: **el frontend nunca se conecta directamente a Supabase, salvo para autenticarse** (ver [Autenticación](../Autenticacion/00-indice-autenticacion.md)). Todo acceso a datos pasa por el backend.

## Documentos

1. [Dominio y DNS: IONOS → Cloudflare → Vercel](01-dominio-dns.md)
2. [Backend: conexión con Supabase, CORS y llamada desde el frontend](02-backend-supabase.md)
