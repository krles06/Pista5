import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/lib/utils';
import type { Microciclo } from '@/lib/types-planificacion';
import type { SesionWithEjercicios } from '@/lib/types-sesiones';
import { useAuth } from './useAuth';

export interface MicrocicloDestino extends Microciclo {
    id_temporada: string;
}

/** Todos los microciclos del entrenador, por fecha y con su temporada. */
export function useMicrociclosDestino() {
    const { session } = useAuth();

    return useQuery({
        queryKey: ['microciclos', 'destino', session?.user?.id],
        queryFn: async () => {
            const userId = await getAuthenticatedUserId();
            const { data, error } = await supabase
                .from('microciclos')
                .select('*, mesociclos:id_mesociclo!inner(macrociclos:id_macrociclo!inner(id_temporada))')
                .eq('coach_id', userId)
                .order('fecha_inicio', { ascending: true });
            if (error) throw error;
            return data.map(({ mesociclos, ...micro }): MicrocicloDestino => ({
                ...micro,
                id_temporada: mesociclos.macrociclos.id_temporada,
            }));
        },
        enabled: !!session?.user?.id,
        // Se pueden haber creado semanas desde la última vez que se abrió
        staleTime: 0,
    });
}

/** Copia sesiones con sus ejercicios. La asistencia y el análisis posterior no se copian: son de la sesión original. */
export function useCopiarSesiones() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ copias, destino }: { copias: { sesion: SesionWithEjercicios; fecha: string }[]; destino: MicrocicloDestino }) => {
            const userId = await getAuthenticatedUserId();
            const nuevas = copias.map((c) => ({ ...c, id: crypto.randomUUID() }));
            const ids = nuevas.map((n) => n.id);

            const { error } = await supabase.from('sesiones').insert(nuevas.map(({ id, sesion, fecha }) => ({
                id,
                coach_id: userId,
                id_temporada: destino.id_temporada,
                id_microciclo: destino.id,
                fecha,
                lugar: sesion.lugar,
                objetivos: sesion.objetivos,
                material: sesion.material,
                observaciones: sesion.observaciones,
            })));
            if (error) throw error;

            const ejercicios = nuevas.flatMap(({ id, sesion }) => sesion.ejercicios.map((e) => ({
                id_sesion: id,
                id_ejercicio: e.id_ejercicio,
                orden: e.orden,
                minutos: e.minutos,
                numero_jugadores: e.numero_jugadores,
                series: e.series,
                notas_sesion: e.notas_sesion,
            })));
            if (ejercicios.length > 0) {
                const { error: errorEjercicios } = await supabase.from('sesiones_ejercicios').insert(ejercicios);
                if (errorEjercicios) {
                    // Sin los ejercicios la copia no sirve: se retiran las sesiones recién creadas
                    await supabase.from('sesiones').delete().in('id', ids).eq('coach_id', userId);
                    throw errorEjercicios;
                }
            }
            return ids;
        },
        onSettled: (_data, _error, { destino }) => {
            queryClient.invalidateQueries({ queryKey: ['sesiones', destino.id] });
            queryClient.invalidateQueries({ queryKey: ['sesiones-all'] });
        },
    });
}
