import type { Partido } from './types-partidos';

type DatosResultado = Pick<Partido, 'condicion' | 'goles_local' | 'goles_visitante'>;

/** Un partido sin los dos marcadores todavía no se ha jugado. */
export const estaJugado = (p: DatosResultado) => p.goles_local != null && p.goles_visitante != null;

export function getResultado(p: DatosResultado) {
    if (p.goles_local == null || p.goles_visitante == null) {
        return { texto: 'Pendiente', clase: 'bg-blue-500/10 text-blue-500 border-blue-500/20' };
    }
    const diferencia = (p.goles_local - p.goles_visitante) * (p.condicion === 'local' ? 1 : -1);
    if (diferencia > 0) return { texto: 'Victoria', clase: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' };
    if (diferencia < 0) return { texto: 'Derrota', clase: 'bg-red-500/10 text-red-500 border-red-500/20' };
    return { texto: 'Empate', clase: 'bg-zinc-500/10 text-muted-foreground border-zinc-500/20' };
}
