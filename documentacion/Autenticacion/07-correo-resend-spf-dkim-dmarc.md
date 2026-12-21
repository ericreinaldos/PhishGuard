# 7. Correo propio: Resend, SPF, DKIM y DMARC

Los correos de PhishGuard (confirmación de cuenta, recuperación de contraseña) salen desde `PhishGuard <no-reply@phishguard.org.es>`, firmados y autenticados con SPF, DKIM y DMARC.

## Por qué hacía falta

El servidor de correo que trae Supabase por defecto solo envía a los miembros del equipo del proyecto y como máximo 2 correos por hora. Con él, un usuario real no podía registrarse: el correo de confirmación nunca le llegaba.

## Arquitectura

```text
                          Supabase Auth
                               |  SMTP 465 (TLS)  usuario "resend" + API key
                               v
                    +---------------------+
                    |  Resend (eu-west-1) |  firma DKIM como phishguard.org.es
                    +---------------------+
                               |
                               v
                Gmail / Outlook del usuario
                  ├── consulta SPF   ─┐
                  ├── consulta DKIM  ─┼──► DNS de phishguard.org.es (Cloudflare)
                  └── consulta DMARC ─┘
```

Más adelante, los correos de la propia aplicación saldrán por un servidor **Postfix** propio en Proxmox, que usará Resend como relay (smarthost). Está pendiente.

## Paso 1: dominio en Resend

| Ajuste | Valor | Por qué |
|---|---|---|
| Dominio | `phishguard.org.es` | |
| Región | Ireland (`eu-west-1`) | La misma que Supabase: los datos (direcciones de correo) se quedan en la UE (RGPD) |
| Plan | Gratuito: 3.000 correos/mes, 100/día | Suficiente para el proyecto |

## Paso 2: registros DNS en Cloudflare

Importante: aunque el dominio se compró en IONOS, **sus DNS los gestiona Cloudflare**. Los registros se crean allí; en IONOS no tendrían efecto.

Antes de empezar se comprobó que no existía ningún registro SPF, DMARC ni MX previo (solo puede haber uno de cada).

| Nombre | Tipo | Contenido | Para qué |
|---|---|---|---|
| `resend._domainkey` | TXT | `p=MIGfMA0GCSqG…` (clave pública) | **DKIM**: con esta clave pública el destinatario comprueba la firma de cada correo. Demuestra que lo enviamos nosotros y que nadie lo ha modificado |
| `send` | CNAME | `send.forge.rmta.net` | **SPF** del subdominio de envío (dirección de rebote o *Return-Path*): qué servidores pueden enviar en nuestro nombre |
| `rsend` | CNAME | `rsend-euw1.forge.rmta.net` | Infraestructura de Resend en la UE |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine; pct=100; adkim=r; aspf=r;` | **DMARC**: qué hacer con un correo que diga ser de `phishguard.org.es` y no pase SPF/DKIM |

- Los registros de Resend se crearon con **Auto configure** (Cloudflare Domain Connect). El de DMARC se añadió a mano.
- Todos los CNAME de correo van en **DNS only** (nube gris): el proxy de Cloudflare no puede tocar registros de correo.
- El dominio quedó verificado en Resend en unos 2 minutos.

### Política DMARC por fases

```text
p=none        ──►   p=quarantine        ──►   p=reject
solo observar       lo sospechoso a spam      se rechaza lo que no pase
(puesta en marcha)  (tras verificar PASS)     (objetivo final)
```

Estado actual: **`p=quarantine`** (desde el 14/12/2026, tras verificar SPF, DKIM y DMARC en PASS).

| Parte | Significado |
|---|---|
| `p=quarantine` | Lo que diga ser de `@phishguard.org.es` y no pase SPF/DKIM va a spam |
| `pct=100` | Se aplica al 100 % de los correos |
| `adkim=r; aspf=r` | Alineación relajada: se aceptan subdominios como `send.phishguard.org.es` |

Con `p=reject`, nadie puede enviar phishing que se haga pasar por `@phishguard.org.es`: Gmail, Outlook y el resto lo rechazan.

## Paso 3: API key con mínimo privilegio

| Ajuste | Valor | Por qué |
|---|---|---|
| Nombre | `supabase-smtp` | Una clave por servicio: si se filtra, se revoca solo esa |
| Permiso | **Sending access** (no Full access) | Solo puede enviar; no puede gestionar la cuenta ni los dominios |
| Dominio | `phishguard.org.es` | Solo puede enviar desde nuestro dominio |

La clave se muestra una única vez y se pegó directamente en Supabase. No está en el repositorio ni en ningún `.env`.

## Paso 4: SMTP en Supabase

Supabase → Authentication → Emails → SMTP Settings → *Enable custom SMTP*:

| Campo | Valor |
|---|---|
| Sender email | `no-reply@phishguard.org.es` |
| Sender name | `PhishGuard` |
| Host | `smtp.resend.com` |
| Port | `465` (SMTP sobre TLS) |
| Username | `resend` |
| Password | API key `supabase-smtp` (Supabase la guarda cifrada) |

## Verificación

Registro de prueba con una cuenta de Gmail ajena al equipo de Supabase. El correo llegó a la bandeja de entrada (no a spam) en 1 segundo. En Gmail → *Mostrar original*:

```text
De:     PhishGuard <no-reply@phishguard.org.es>
SPF:    PASS con la IP 54.240.3.24
DKIM:   'PASS' con el dominio phishguard.org.es
DMARC:  'PASS'
```

Las tres comprobaciones pasan, y DKIM está **alineado** con nuestro dominio: es lo que hace que DMARC pase.

## Pendiente

- Subir DMARC a `p=reject` cuando el Postfix esté probado.
- Servidor Postfix propio en Proxmox con relay por Resend y DKIM propio (OpenDKIM).
