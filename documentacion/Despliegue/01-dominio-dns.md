# Dominio y DNS: IONOS → Cloudflare → Vercel

Fecha: 2–3 de diciembre de 2026

## Resultado

```text
+-------------------+   nameservers   +-------------------+
|      IONOS        | --------------> |    Cloudflare     |
| registra dominio  |                 |  gestiona el DNS  |
+-------------------+                 +-------------------+
                                        |             |
                              CNAME raiz|             |CNAME www
                                        v             v
                                      +-----------------+
                                      |     Vercel      |
                                      +-----------------+
                                               |
       phishguard.org.es  --(308)-->  www.phishguard.org.es  (Production)
```

| Qué | Dónde | Valor |
|---|---|---|
| Registro del dominio | IONOS | `phishguard.org.es` |
| Nameservers | IONOS → Cloudflare | `perla.ns.cloudflare.com`, `peyton.ns.cloudflare.com` |
| DNS | Cloudflare (Free) | estado **Active** |
| Web | Vercel, proyecto `phish-guard` | `www.phishguard.org.es` (el dominio raíz redirige con 308) |

## 1. Por qué Cloudflare

- DNS Anycast, DNSSEC y protección DDoS gratis.
- Panel único para todos los subdominios del proyecto (web, futura API, etc.).
- El dominio **sigue registrado en IONOS**: solo se delega el DNS. Además, un dominio recién comprado no se puede transferir durante 60 días, y Cloudflare no actúa como registrador de dominios `.es`.

En Cloudflare se eligió **«Connect a domain»**, no «Transfer a domain».

## 2. Cambio de nameservers en IONOS

1. Cloudflare → **Add a domain** → `phishguard.org.es` → plan **Free**.
2. Cloudflare asigna dos nameservers (`perla` y `peyton`).
3. IONOS → **Dominios y SSL** → `phishguard.org.es` → **Servidores de nombres** → **personalizados** → pegar los dos de Cloudflare.
4. DNSSEC no estaba activo en IONOS, así que no hubo que desactivarlo antes.
5. Cloudflare marca el dominio como **Active** cuando Red.es propaga el cambio.

Comprobación:

```powershell
nslookup -type=NS phishguard.org.es
```

Deben aparecer `perla.ns.cloudflare.com` y `peyton.ns.cloudflare.com`.

### Incidencia: dominio comprado dos veces

El dominio aparecía duplicado en IONOS (dos contratos del mismo dominio) y el panel mostraba «No se han podido cargar los datos». Se pidió a soporte (soporte@ionos.es) anular el duplicado con reembolso y, cuando el contrato bueno quedó accesible, se cambiaron los nameservers.

## 3. Vincular el dominio con Vercel

1. Vercel → proyecto `phish-guard` → **Settings → Domains** → **Add Existing** → `phishguard.org.es`.
2. Opción marcada: **Redirect apex domains to www** → la raíz redirige a `www`.
3. Vercel indica los registros DNS que hay que crear.

> Ojo: el botón **Add Custom Domain** de la portada del proyecto solo busca dominios comprados en Vercel. Hay que ir a Settings → Domains.

## 4. Registros DNS en Cloudflare

| Tipo | Name | Target | Proxy |
|---|---|---|---|
| CNAME | `www` | `5174980614f13f4e.vercel-dns-017.com` | DNS only (nube gris) |
| CNAME | `@` | `5174980614f13f4e.vercel-dns-017.com` | DNS only (nube gris) |

- El campo **Name** es lo que va delante del dominio:

  ```
  www  →  www.phishguard.org.es
  @    →  phishguard.org.es      (el dominio a secas)
  ```

  Son dos direcciones distintas y cada una necesita su registro.
- Un CNAME en la raíz (`@`) no es estándar, pero Cloudflare lo admite mediante **CNAME flattening**.
- **Proxy desactivado (DNS only)**: Vercel ya pone su propio certificado SSL y CDN. Con la nube naranja suelen aparecer errores de certificado o bucles de redirección. El aviso amarillo de Cloudflare («Proxying is required…») se ignora.

Tras crear los dos registros, en Vercel → Domains → botón ⟳, los tres dominios aparecen verificados (✅).

## 5. Verificación

- Desde datos móviles, `https://phishguard.org.es` carga la web con candado y redirige a `www`.
- Desde la red del centro sale **«FortiGuard Intrusion Prevention – Access Blocked»**, categoría **Newly Observed Domain**.

### Bloqueo de Fortinet

No es un fallo de la configuración: el firewall Fortinet de la red bloquea los dominios recién registrados. Soluciones:

1. Pedir la reclasificación desde el enlace de la propia página de bloqueo (1–3 días).
2. Pedir al administrador de la red que añada `phishguard.org.es` a la lista blanca (lo más rápido para la presentación).
3. La categoría desaparece sola cuando el dominio deja de ser «nuevo» (unas semanas).

## Pendiente

- Subdominio `api.phishguard.org.es` para el backend, cuando se decida dónde se publica.
- Activar DNSSEC en Cloudflare y poner el registro DS en IONOS.
- Activar 2FA en las cuentas de Vercel, Cloudflare e IONOS.
