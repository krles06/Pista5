import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/lib/utils';
import type { DatosEstadisticas } from '@/lib/estadisticas';
import { useAuth } from './useAuth';

/** Asistencia y alineaciones de una temporada ('all' = todas). */
export function useEstadisticas(temporadaId: string) {
    const { session } = useAuth();

    return useQuery({
        queryKey: ['estadisticas', temporadaId, session?.user?.id],
        queryFn: async (): Promise<DatosEstadisticas> => {
            const userId = await getAuthenticatedUserId();
            let sesiones = supabase
                .from('sesiones')
                .select('id, fecha, objetivos, asistencia:asistencia_sesion(id_jugador, asistio, rpe)')
                .eq('coach_id', userId)
                .order('fecha', { ascending: true });
            let partidos = supabase
                .from('calendario')
                .select('id, fecha, rival, condicion, goles_local, goles_visitante, alineacion:partido_jugadores(*)')
                .eq('coach_id', userId)
                .order('fecha', { ascending: true });
            if (temporadaId !== 'all') {
                sesiones = sesiones.eq('id_temporada', temporadaId);
                partidos = partidos.eq('id_temporada', temporadaId);
            }

            const [s, p] = await Promise.all([sesiones, partidos]);
            if (s.error) throw s.error;
            if (p.error) throw p.error;
            return { sesiones: s.data, partidos: p.data };
        },
        enabled: !!session?.user?.id,
        // Depende de sesiones, asistencia y partidos: se recalcula al entrar
        staleTime: 0,
    });
}
