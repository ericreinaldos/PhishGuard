# 9. Avisos de seguridad y buzón de soporte

Si alguien cambia la contraseña o el correo de una cuenta, su dueño recibe un aviso al momento. Si no fue él, tiene a quién escribir: `soporte@phishguard.org.es`.

## Avisos de seguridad

Supabase → Authentication → Emails → Templates → sección **Security**:

| Aviso | Estado | Asunto | Se envía a | Variables |
|---|---|---|---|---|
| Password changed | ✅ Activado | Tu contraseña de PhishGuard ha cambiado | El correo de la cuenta | `.Email` |
| Email address changed | ✅ Activado | El correo de tu cuenta de PhishGuard ha cambiado | Solo el correo **antiguo** | `.OldEmail`, `.Email` (el nuevo) |
| Phone, MFA, métodos de inicio de sesión | Desactivados | — | — | No se usan todavía (MFA: al implementar el 2FA) |

Plantillas: `supabase/templates/aviso-contrasena-cambiada.html` y `aviso-correo-cambiado.html` (commit `1fb7b22`).

### Sin botones ni enlaces, a propósito

«Tu contraseña ha cambiado, pulsa aquí» es uno de los cebos de phishing más habituales. Por eso los avisos de PhishGuard **no llevan ningún enlace**: indican que se entre escribiendo `phishguard.org.es` en el navegador.

> Regla para el usuario: un aviso de seguridad de PhishGuard nunca lleva botones ni te pide pulsar un enlace. Si recibes uno que lo hace, es falso.

Algunos clientes de correo, como Gmail, pueden convertir por su cuenta el texto `phishguard.org.es` en un enlace.

Además, no hay ningún token que entregar, así que un botón solo ahorraría teclear. Incluso la web del pie va como texto.

### Qué dicen

**Contraseña cambiada.** Si has sido tú, no tienes que hacer nada. Si no:
1. Cambia la contraseña de tu correo y revisa sus sesiones abiertas y reglas de reenvío.
2. Escribe `phishguard.org.es`, entra en «Iniciar sesión» y usa «¿Olvidaste tu contraseña?».
3. Cambia la contraseña en otros sitios donde la repitas.

**Correo cambiado.** Muestra el correo anterior y el nuevo. Si no has sido tú, asegura primero tu buzón: con *Secure email change* activado, el cambio se confirma desde las dos direcciones, así que alguien pudo entrar en él. En este caso «recuperar la contraseña» no sirve, porque el enlace iría al correo nuevo (quizá el del atacante): la víctima debe escribir a **soporte@phishguard.org.es**.

## Buzón `soporte@phishguard.org.es`

Creado con **Cloudflare Email Routing** (gratuito): no es un buzón real, sino una dirección que reenvía al correo del equipo.

```text
Usuario ──► soporte@phishguard.org.es ──► Cloudflare Email Routing ──► Gmail del equipo
```

| Ajuste | Valor |
|---|---|
| Regla | `soporte@phishguard.org.es` → *Send to an email* → Gmail del equipo (dirección verificada) |
| Catch-all | Desactivado: correos a direcciones inventadas (`loquesea@…`) no se aceptan, para evitar spam |

### Registros DNS añadidos (Cloudflare)

| Registro | Nombre | Para qué |
|---|---|---|
| MX ×3 | `phishguard.org.es` → `route1/2/3.mx.cloudflare.net` | Recibir correo en el dominio |
| TXT (DKIM) | `cf2024-1._domainkey` | Firma de Cloudflare al reenviar |
| TXT (SPF) | `phishguard.org.es` → `v=spf1 include:_spf.mx.cloudflare.net ~all` | SPF del dominio raíz |

**No chocan con Resend**: Resend usa el subdominio `send.phishguard.org.es` para su MX/SPF y el selector `resend._domainkey` para su DKIM. Los selectores DKIM distintos conviven sin problema.

```text
phishguard.org.es
├── MX  → route1/2/3.mx.cloudflare.net    RECIBIR (soporte@)
├── SPF → include:_spf.mx.cloudflare.net
├── _dmarc → p=quarantine
├── resend._domainkey   → firma de Resend (ENVIAR)
├── cf2024-1._domainkey → firma de Cloudflare (reenvíos)
└── send. → SPF/MX de Resend               ENVIAR
```

## Pruebas (18/12/2026)

| Prueba | Resultado |
|---|---|
| MX publicados (`dns.google/resolve?name=phishguard.org.es&type=MX`) | ✅ route1, route2 y route3 |
| Correo desde una cuenta externa a `soporte@` | ✅ *Forwarded* en el Activity log y recibido en el Gmail del equipo |
| Cambio de contraseña por recuperación | ✅ Llegan «Restablece tu contraseña» y después «Tu contraseña de PhishGuard ha cambiado», sin enlaces |
| Aviso de cambio de correo | Pendiente: requiere que Ajustes permita cambiar el correo |

Nota: si se envía a `soporte@` desde la misma cuenta de Gmail que recibe el reenvío, Gmail no lo muestra en Recibidos (ya está en Enviados). Hay que probar desde otra cuenta.
