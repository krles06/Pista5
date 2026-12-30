import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';
import type { AsistenciaSesion, AsistenciaUpdate } from '@/lib/types-sesiones';

export function useAsistencia(id_sesion?: string) {
    const { coach } = useAuth();
    return useQuery({
        queryKey: ['asistencia', id_sesion],
        queryFn: async () => {
            if (!coach || !id_sesion) return [];
            const { data, error } = await supabase
                .from('asistencia_sesion')
                .select(`
                    *,
                    jugador:jugadores(nombre, posicion)
                `)
                .eq('id_sesion', id_sesion)
                .order('created_at', { ascending: true });

            if (error) throw error;
            return data as AsistenciaSesion[];
        },
        enabled: !!coach && !!id_sesion,
    });
}

export function useUpdateAsistencia() {
    const queryClient = useQueryClient();
    const { coach } = useAuth();

    return useMutation({
        mutationFn: async ({ id_sesion, asistencia }: { id_sesion: string, asistencia: AsistenciaUpdate[] }) => {
            if (!coach) throw new Error('No coach found');

            // Reemplaza la lista completa en una sola transacción
            const { error } = await supabase.rpc('guardar_asistencia', {
                p_id_sesion: id_sesion,
                p_asistencia: asistencia,
            });
            if (error) throw error;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['asistencia', variables.id_sesion] });
        },
    });
}
