import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/lib/utils';
import { useAuth } from './useAuth';
import type { Partido, PartidoInsert, PartidoWithDetalles, AlineacionUpdate } from '@/lib/types-partidos';

export function usePartidos(id_temporada?: string) {
    const { session } = useAuth();
    return useQuery({
        queryKey: ['partidos', id_temporada, session?.user?.id],
        queryFn: async () => {
            const userId = await getAuthenticatedUserId();
            let query = supabase
                .from('calendario')
                .select('*')
                .eq('coach_id', userId)
                .order('fecha', { ascending: false });

            if (id_temporada) {
                query = query.eq('id_temporada', id_temporada);
            }

            const { data, error } = await query;
            if (error) throw error;
            return data as Partido[];
        },
        enabled: !!session?.user?.id,
    });
}

export function usePartido(id?: string) {
    const { session } = useAuth();
    return useQuery({
        queryKey: ['partido', id],
        queryFn: async () => {
            if (!id) return null;
            const userId = await getAuthenticatedUserId();
            const { data, error } = await supabase
                .from('calendario')
                .select(`
                    *,
                    alineacion:partido_jugadores(
                        *,
                        jugador:jugadores(nombre, posicion)
                    )
                `)
                .eq('id', id)
                .eq('coach_id', userId)
                .single();

            if (error) throw error;
            return data as PartidoWithDetalles;
        },
        enabled: !!id && !!session?.user?.id,
    });
}

export function useCreatePartido() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ partido, alineacion }: { partido: PartidoInsert, alineacion: AlineacionUpdate[] }) => {
            // Partido y alineación se guardan en una sola transacción
            const { data, error } = await supabase.rpc('guardar_partido', {
                p_id: null,
                p_partido: partido,
                p_alineacion: alineacion,
            });
            if (error) throw error;
            return data as Partido;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['partidos'] });
        },
    });
}

export function useUpdatePartido() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, partido, alineacion }: { id: string, partido: PartidoInsert, alineacion: AlineacionUpdate[] }) => {
            // Partido y alineación se guardan en una sola transacción
            const { error } = await supabase.rpc('guardar_partido', {
                p_id: id,
                p_partido: partido,
                p_alineacion: alineacion,
            });
            if (error) throw error;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['partidos'] });
            queryClient.invalidateQueries({ queryKey: ['partido', variables.id] });
        },
    });
}

export function useDeletePartido() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const userId = await getAuthenticatedUserId();
            const { error } = await supabase
                .from('calendario')
                .delete()
                .eq('id', id)
                .eq('coach_id', userId);

            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['partidos'] });
        },
    });
}
