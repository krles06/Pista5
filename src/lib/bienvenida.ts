import type { Session } from '@supabase/supabase-js';

// Las cuentas anteriores no la reciben. Debe coincidir con la función bienvenida-email.
const DESDE = Date.parse('2026-12-31T00:00:00Z');
const pedidas = new Set<string>();

/**
 * Pide el email de bienvenida la primera vez que entra una cuenta nueva ya confirmada.
 * La función garantiza que se envía una sola vez; si falla, se reintenta en la siguiente visita.
 */
export function pedirBienvenida({ user, access_token }: Session) {
    if (Date.parse(user.created_at) < DESDE || !user.email_confirmed_at) return;
    if (user.app_metadata.bienvenida_enviada || pedidas.has(user.id)) return;
    pedidas.add(user.id);

    fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bienvenida-email`, {
        method: 'POST',
        headers: {
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${access_token}`,
        },
    }).catch(() => { /* no es crítico */ });
}
