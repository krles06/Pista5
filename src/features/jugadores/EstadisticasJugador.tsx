import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { BarChart3 } from 'lucide-react';

import { useEstadisticas } from '@/hooks/useEstadisticas';
import { calcularEstadisticas, formatoRpe, sesionesDe } from '@/lib/estadisticas';
import type { Jugador } from '@/lib/types-jugadores';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GraficoEsfuerzo } from './GraficoEsfuerzo';
import { SelectorTemporada } from './SelectorTemporada';

const ULTIMAS = 12;

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string | number; detalle?: string }) {
    return (
        <div className="rounded-xl border border-border bg-background/40 p-3">
            <p className="text-xs text-muted-foreground">{titulo}</p>
            <p className="text-2xl font-bold text-foreground">{valor}</p>
            {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
        </div>
    );
}

export function EstadisticasJugador({ jugador }: { jugador: Jugador }) {
    const [temporada, setTemporada] = useState(jugador.id_temporada || 'all');
    const { data, isError } = useEstadisticas(temporada);

    const e = data && calcularEstadisticas(data, jugador.id);
    const sesiones = data ? sesionesDe(data, jugador.id) : [];
    const conEsfuerzo = sesiones.flatMap((s) => (s.rpe == null ? [] : [{ ...s, rpe: s.rpe }])).slice(-ULTIMAS);

    return (
        <Card className="border-border bg-card shadow-xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50">
                <CardTitle className="text-foreground flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-emerald-500" /> Estadísticas
                </CardTitle>
                <SelectorTemporada valor={temporada} onCambio={setTemporada} />
            </CardHeader>
            <CardContent className="space-y-6">
                {isError ? (
                    <p className="text-sm text-red-400">No se han podido cargar las estadísticas. Recarga la página.</p>
                ) : !e ? (
                    <p className="text-sm text-muted-foreground">Cargando estadísticas...</p>
                ) : e.sesiones === 0 && e.partidos === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Aún no hay datos en esta temporada. Aparecerán cuando guardes la asistencia de una sesión o lo incluyas en un partido con marcador.
                    </p>
                ) : (
                    <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <Dato titulo="Asistencia" valor={e.asistencia == null ? '–' : `${e.asistencia} %`} detalle={`${e.asistidas} de ${e.sesiones} sesiones`} />
                            <Dato titulo="Esfuerzo medio" valor={formatoRpe(e.rpe)} detalle="RPE, de 1 a 10" />
                            <Dato titulo="Partidos" valor={e.partidos} detalle={`${e.titular} de titular`} />
                            <Dato titulo="Minutos" valor={e.minutos} detalle={e.partidos ? `${Math.round(e.minutos / e.partidos)} por partido` : undefined} />
                            <Dato titulo="Goles" valor={e.goles} />
                            <Dato titulo="Tarjetas" valor={e.amarillas + e.rojas} detalle={`${e.amarillas} ${e.amarillas === 1 ? 'amarilla' : 'amarillas'} · ${e.rojas} ${e.rojas === 1 ? 'roja' : 'rojas'}`} />
                        </div>

                        {conEsfuerzo.length > 0 && <GraficoEsfuerzo puntos={conEsfuerzo} />}

                        {sesiones.length > 0 && (
                            <details className="text-sm">
                                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Ver sesión a sesión</summary>
                                <ul className="mt-2 divide-y divide-border">
                                    {[...sesiones].reverse().map((s) => (
                                        <li key={s.id}>
                                            <Link to={`/sesiones/${s.id}/ver`} className="flex justify-between gap-3 py-2 hover:text-emerald-500">
                                                <span className="truncate">{format(parseISO(s.fecha), 'd MMM yyyy', { locale: es })} · {s.objetivos || 'Sesión'}</span>
                                                <span className="shrink-0 text-muted-foreground">{!s.asistio ? 'No asistió' : s.rpe == null ? 'Asistió' : `RPE ${s.rpe}`}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
