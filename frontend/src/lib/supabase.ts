import { createClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase para el frontend.
 *
 * Se usa SOLO para autenticación (Supabase Auth): registro, inicio y cierre
 * de sesión y gestión del token del usuario.
 *
 * Usa la clave publishable, que es pública por diseño (acaba dentro del
 * JavaScript que se descarga el navegador). Aun así, no da acceso a ninguna
 * tabla, porque en este proyecto:
 *   - la Data API de Supabase está desactivada, y
 *   - RLS está activado sin ninguna política, así que se deniega todo.
 * Los datos se leen y escriben únicamente a través del backend FastAPI.
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const missing = [
  !supabaseUrl && "VITE_SUPABASE_URL",
  !supabasePublishableKey && "VITE_SUPABASE_PUBLISHABLE_KEY",
].filter(Boolean);

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    `Falta configuración de Supabase: ${missing.join(", ")}. ` +
      "Añádela a frontend/.env (ver frontend/.env.example) y reinicia el servidor de Vite.",
  );
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    // Guarda la sesión en el navegador para no perderla al recargar.
    persistSession: true,
    // Renueva el token de acceso automáticamente antes de que caduque.
    autoRefreshToken: true,
    // Lee la sesión de la URL al volver de un enlace de confirmación o recuperación.
    detectSessionInUrl: true,
  },
});
