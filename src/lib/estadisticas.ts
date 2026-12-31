import { estaJugado } from './partidos';
import type { Partido, PartidoJugador } from './types-partidos';

export interface SesionConAsistencia {
    id: string;
    fecha: string;
    objetivos: string | null;
    asistencia: { id_jugador: string; asistio: boolean | null; rpe: number | null }[];
}

export type PartidoConAlineacion = Pick<Partido, 'id' | 'fecha' | 'rival' | 'condicion' | 'goles_local' | 'goles_visitante'> & {
    alineacion: Pick<PartidoJugador, 'id_jugador' | 'es_titular' | 'minutos_jugados' | 'goles' | 'amarillas' | 'rojas'>[];
};

export interface DatosEstadisticas {
    sesiones: SesionConAsistencia[];
    partidos: PartidoConAlineacion[];
}

/** null = todavía no hay datos con los que calcularlo (no es lo mismo que cero). */
export interface Estadisticas {
    sesiones: number;
    asistidas: number;
    asistencia: number | null;
    rpe: number | null;
    partidos: number;
    titular: number;
    minutos: number;
    goles: number;
    amarillas: number;
    rojas: number;
}

/** Sesiones con la asistencia de este jugador apuntada, de la más antigua a la más reciente. */
export const sesionesDe = ({ sesiones }: DatosEstadisticas, idJugador: string) =>
    sesiones.flatMap(({ id, fecha, objetivos, asistencia }) => {
        const a = asistencia.find((x) => x.id_jugador === idJugador);
        return a ? [{ id, fecha: fecha.slice(0, 10), objetivos, asistio: !!a.asistio, rpe: a.asistio ? a.rpe : null }] : [];
    });

export function calcularEstadisticas(datos: DatosEstadisticas, idJugador: string): Estadisticas {
    const sesiones = sesionesDe(datos, idJugador);
    const asistidas = sesiones.filter((s) => s.asistio).length;
    const esfuerzos = sesiones.flatMap((s) => (s.rpe == null ? [] : [s.rpe]));
    // Un partido pendiente puede tener ya la convocatoria hecha: no cuenta hasta que tiene marcador
    const jugados = datos.partidos.filter(estaJugado).flatMap((p) => p.alineacion.filter((a) => a.id_jugador === idJugador));
    const suma = (campo: 'minutos_jugados' | 'goles' | 'amarillas' | 'rojas') => jugados.reduce((t, a) => t + (a[campo] ?? 0), 0);

    return {
        sesiones: sesiones.length,
        asistidas,
        asistencia: sesiones.length ? Math.round((asistidas / sesiones.length) * 100) : null,
        rpe: esfuerzos.length ? esfuerzos.reduce((t, n) => t + n, 0) / esfuerzos.length : null,
        partidos: jugados.length,
        titular: jugados.filter((a) => a.es_titular).length,
        minutos: suma('minutos_jugados'),
        goles: suma('goles'),
        amarillas: suma('amarillas'),
        rojas: suma('rojas'),
    };
}

export const formatoRpe = (rpe: number | null) =>
    rpe == null ? '–' : rpe.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
