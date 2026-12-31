import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map(o => o.trim()).filter(Boolean);

function getCorsHeaders(requestOrigin: string | null) {
    // pista5.app redirige a www.pista5.app: permitir una dirección permite también su variante con www
    const withoutWww = requestOrigin?.replace(/^(https?:\/\/)www\./, '$1') ?? '';
    const origin = requestOrigin && (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(requestOrigin) || ALLOWED_ORIGINS.includes(withoutWww))
        ? requestOrigin
        : ALLOWED_ORIGINS[0] ?? '';
    return {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Vary': 'Origin',
    };
}

async function deleteUserFiles(adminClient: any, bucket: string, userId: string) {
    const pageSize = 1000;
    const paths: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await adminClient.storage.from(bucket).list(userId, { limit: pageSize, offset });
        if (error) throw error;
        paths.push(...data.map((f: { name: string }) => `${userId}/${f.name}`));
        if (data.length < pageSize) break;
    }

    // Conserva las imágenes que siguen usando ejercicios de otros entrenadores
    if (bucket === 'ejercicios-imagenes' && paths.length > 0) {
        const { data, error } = await adminClient
            .from('ejercicios')
            .select('url_imagen')
            .like('url_imagen', `${userId}/%`);
        if (error) throw error;
        const enUso = new Set(data.map((e: { url_imagen: string }) => e.url_imagen));
        paths.splice(0, paths.length, ...paths.filter((p) => !enUso.has(p)));
    }

    for (let i = 0; i < paths.length; i += pageSize) {
        const { error } = await adminClient.storage.from(bucket).remove(paths.slice(i, i + pageSize));
        if (error) throw error;
    }
}

serve(async (req) => {
    const corsHeaders = getCorsHeaders(req.headers.get('Origin'));

    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) throw new Error('Unauthenticated');

        // Verify the user's JWT
        const anonClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_ANON_KEY') ?? ''
        );
        const { data: { user }, error: authError } = await anonClient.auth.getUser(
            authHeader.replace('Bearer ', '')
        );
        if (authError || !user) throw new Error('Unauthenticated');

        // Use service role to delete the user (admin operation)
        const adminClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        );

        // Las tablas se borran en cascada; los archivos de Storage, no
        const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
        if (deleteError) throw deleteError;

        // La cuenta ya no existe: un fallo aquí se registra, pero no debe parecer que el borrado falló
        for (const bucket of ['jugadores-fotos', 'ejercicios-imagenes']) {
            try {
                await deleteUserFiles(adminClient, bucket, user.id);
            } catch (e) {
                console.error(`No se pudieron borrar los archivos de ${bucket}/${user.id}`, e);
            }
        }

        return new Response(JSON.stringify({ success: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        });

    } catch (error: any) {
        const isClientError = ['Unauthenticated'].includes(error.message);
        return new Response(
            JSON.stringify({ error: isClientError ? error.message : 'Internal server error' }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: isClientError ? 401 : 500,
            }
        );
    }
});
