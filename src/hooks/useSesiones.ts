import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/lib/utils';
import type { Sesion, SesionWithEjercicios } from '@/lib/types-sesiones';
import { useAuth } from './useAuth';

// Fetch all sessions for a specific microcycle with their exercises
export function useSesiones(microcicloId?: string) {
    const { session } = useAuth();

    return useQuery({
        queryKey: ['sesiones', microcicloId, session?.user?.id],
        queryFn: async () => {
            if (!microcicloId) return [];
            const userId = await getAuthenticatedUserId();

            const { data, error } = await supabase
                .from('sesiones')
                .select(`
                    *,
                    ejercicios:sesiones_ejercicios (
                        id,
                        id_ejercicio,
                        orden,
                        minutos,
                        numero_jugadores,
                        series,
                        notas_sesion,
                        ejercicio:ejercicios (*)
                    )
                `)
                .eq('id_microciclo', microcicloId)
                .eq('coach_id', userId)
                .order('fecha', { ascending: true })
                .order('orden', { foreignTable: 'sesiones_ejercicios', ascending: true });

            if (error) throw error;
            return data as SesionWithEjercicios[];
        },
        enabled: !!microcicloId && !!session?.user?.id,
    });
}

// Fetch all sessions globally for the coach (optional filter by temporadaId)
export function useAllSesiones(temporadaId?: string) {
    const { session } = useAuth();

    return useQuery({
        queryKey: ['sesiones-all', temporadaId, session?.user?.id],
        queryFn: async () => {
            const userId = await getAuthenticatedUserId();

            let query = supabase
                .from('sesiones')
                .select(`
                    *,
                    ejercicios:sesiones_ejercicios (
                        id,
                        id_ejercicio,
                        orden,
                        minutos,
                        numero_jugadores,
                        series,
                        notas_sesion,
                        ejercicio:ejercicios (*)
                    )
                `)
                .eq('coach_id', userId)
                .order('fecha', { ascending: true })
                .order('orden', { foreignTable: 'sesiones_ejercicios', ascending: true });

            if (temporadaId) {
                query = query.eq('id_temporada', temporadaId);
            }

            const { data, error } = await query;

            if (error) throw error;
            return data as SesionWithEjercicios[];
        },
        enabled: !!session?.user?.id,
    });
}

// Next planned session, today included
export function useProximaSesion() {
    const { session } = useAuth();

    return useQuery({
        // Bajo 'sesiones-all' para que se refresque al crear, editar o borrar sesiones
        queryKey: ['sesiones-all', 'proxima', session?.user?.id],
        queryFn: async () => {
            const userId = await getAuthenticatedUserId();
            const { data, error } = await supabase
                .from('sesiones')
                .select('id, fecha, objetivos, lugar')
                .eq('coach_id', userId)
                .gte('fecha', format(new Date(), 'yyyy-MM-dd'))
                .order('fecha', { ascending: true })
                .limit(1);

            if (error) throw error;
            return data[0] ?? null;
        },
        enabled: !!session?.user?.id,
    });
}

// Fetch single session with its exercises
export function useSesion(id?: string) {
    const { session } = useAuth();

    return useQuery({
        queryKey: ['sesion', id],
        queryFn: async () => {
            if (!id) return null;
            const userId = await getAuthenticatedUserId();

            // Get session data with joined exercises in ONE query
            const { data, error } = await supabase
                .from('sesiones')
                .select(`
                    *,
                    ejercicios:sesiones_ejercicios (
                        id,
                        id_ejercicio,
                        orden,
                        minutos,
                        numero_jugadores,
                        series,
                        notas_sesion,
                        ejercicio:ejercicios (*)
                    )
                `)
                .eq('id', id)
                .eq('coach_id', userId)
                .order('orden', { foreignTable: 'sesiones_ejercicios', ascending: true })
                .single();

            if (error) throw error;

            return data as SesionWithEjercicios;
        },
        enabled: !!id && !!session?.user?.id,
    });
}

// Create session and optionally its exercises
export function useCreateSesion() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            sesion,
            ejercicios
        }: {
            sesion: Omit<Sesion, 'id' | 'coach_id' | 'created_at' | 'updated_at'>;
            ejercicios?: Array<{
                id_ejercicio: string;
                minutos?: number;
                numero_jugadores?: number;
                series?: number;
                notas_sesion?: string;
            }>
        }) => {
            // Sesión y ejercicios se guardan en una sola transacción
            const { data, error } = await supabase.rpc('guardar_sesion', {
                p_id: null,
                p_sesion: sesion,
                p_ejercicios: ejercicios ?? [],
            });
            if (error) throw error;
            return data as Sesion;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['sesiones', variables.sesion.id_microciclo] });
            queryClient.invalidateQueries({ queryKey: ['sesiones-all'] });
        },
    });
}

// Update session and its set of exercises
export function useUpdateSesion() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            id,
            sesion,
            ejercicios
        }: {
            id: string;
            sesion: Omit<Sesion, 'id' | 'coach_id' | 'created_at' | 'updated_at'>;
            ejercicios: Array<{
                id_ejercicio: string;
                minutos?: number;
                numero_jugadores?: number;
                series?: number;
                notas_sesion?: string;
            }>
        }) => {
            // Sesión y ejercicios se guardan en una sola transacción
            const { data, error } = await supabase.rpc('guardar_sesion', {
                p_id: id,
                p_sesion: sesion,
                p_ejercicios: ejercicios,
            });
            if (error) throw error;
            return data as Sesion;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['sesiones', data.id_microciclo] });
            queryClient.invalidateQueries({ queryKey: ['sesion', data.id] });
            queryClient.invalidateQueries({ queryKey: ['sesiones-all'] });
        },
    });
}

// Delete session
export function useDeleteSesion() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const userId = await getAuthenticatedUserId();
            const { data, error } = await supabase
                .from('sesiones')
                .delete()
                .eq('id', id)
                .eq('coach_id', userId)
                .select()
                .single();

            if (error) throw error;
            return data as Sesion;
        },
        onSuccess: (data) => {
            if (data) {
                queryClient.invalidateQueries({ queryKey: ['sesiones', data.id_microciclo] });
                queryClient.invalidateQueries({ queryKey: ['sesiones-all'] });
            }
        },
    });
}
