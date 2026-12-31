import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';

import { useEstadisticas } from '@/hooks/useEstadisticas';
import { useJugadores } from '@/hooks/useJugadores';
import { calcularEstadisticas, formatoRpe, type Estadisticas } from '@/lib/estadisticas';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SelectorTemporada } from './SelectorTemporada';

type Columna = 'asistencia' | 'rpe' | 'partidos' | 'minutos' | 'goles' | 'amarillas' | 'rojas';

const COLUMNAS: { id: Columna; titulo: string; valor?: (e: Estadisticas) => string }[] = [
    { id: 'asistencia', titulo: 'Asistencia', valor: (e) => (e.asistencia == null ? '–' : `${e.asistencia} %`) },
    { id: 'rpe', titulo: 'Esfuerzo', valor: (e) => formatoRpe(e.rpe) },
    { id: 'partidos', titulo: 'Partidos' },
    { id: 'minutos', titulo: 'Minutos' },
    { id: 'goles', titulo: 'Goles' },
    { id: 'amarillas', titulo: 'Amarillas' },
    { id: 'rojas', titulo: 'Rojas' },
];

export default function EstadisticasPage() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const temporada = params.get('temporada') || 'all';
    const { data: jugadores, isError: errorJugadores } = useJugadores(temporada);
    const { data, isError } = useEstadisticas(temporada);
    const [orden, setOrden] = useState<{ por: Columna | 'nombre'; desc: boolean }>({ por: 'nombre', desc: false });

    const filas = data && jugadores?.map((j) => ({ j, nombre: [j.nombre, j.apellidos].filter(Boolean).join(' '), e: calcularEstadisticas(data, j.id) }));
    filas?.sort((a, b) => {
        const porNombre = a.nombre.localeCompare(b.nombre, 'es');
        if (orden.por === 'nombre') return orden.desc ? -porNombre : porNombre;
        const x = a.e[orden.por], y = b.e[orden.por];
        // Sin datos, siempre al final
        if (x == null || y == null) return x === y ? porNombre : x == null ? 1 : -1;
        return (orden.desc ? y - x : x - y) || porNombre;
    });
    const sinDatos = filas?.every((f) => f.e.sesiones === 0 && f.e.partidos === 0);

    const cabecera = (por: Columna | 'nombre', titulo: string) => {
        const activa = orden.por === por;
        const Flecha = orden.desc ? ArrowDown : ArrowUp;
        return (
            <button
                type="button"
                onClick={() => setOrden(activa ? { por, desc: !orden.desc } : { por, desc: por !== 'nombre' })}
                className={`inline-flex items-center gap-1 py-3 font-medium hover:text-foreground ${activa ? 'text-foreground' : ''}`}
            >
                {titulo}{activa && <Flecha className="h-3 w-3" />}
            </button>
        );
    };
    const ariaSort = (por: Columna | 'nombre') => (orden.por !== por ? undefined : orden.desc ? 'descending' as const : 'ascending' as const);

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" aria-label="Volver" onClick={() => navigate(-1)} className="border-border bg-card shrink-0">
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Estadísticas</h1>
                    <p className="text-sm text-muted-foreground">Toca una columna para ordenar.</p>
                </div>
            </div>

            <SelectorTemporada valor={temporada} onCambio={(id) => setParams(id === 'all' ? {} : { temporada: id }, { replace: true })} />

            {isError || errorJugadores ? (
                <p className="text-sm text-red-400">No se han podido cargar las estadísticas. Recarga la página.</p>
            ) : !filas ? (
                <p className="text-sm text-muted-foreground">Cargando estadísticas...</p>
            ) : filas.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay jugadores en esta temporada.</p>
            ) : (
                <>
                    {sinDatos && (
                        <p className="text-sm text-amber-500">
                            Aún no hay datos. Guarda la asistencia de una sesión, o la convocatoria de un partido con marcador, y aparecerán aquí.
                        </p>
                    )}
                    <Card className="py-0 gap-0 border-border bg-card overflow-x-auto">
                        <table className="w-full text-sm tabular-nums">
                            <thead className="border-b border-border text-xs text-muted-foreground">
                                <tr>
                                    <th scope="col" aria-sort={ariaSort('nombre')} className="sticky left-0 z-10 bg-card px-4 text-left">{cabecera('nombre', 'Jugador')}</th>
                                    {COLUMNAS.map((c) => (
                                        <th key={c.id} scope="col" aria-sort={ariaSort(c.id)} className="px-3 text-right whitespace-nowrap">{cabecera(c.id, c.titulo)}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filas.map(({ j, nombre, e }) => (
                                    <tr key={j.id}>
                                        <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-3 text-left font-medium max-w-[9rem] sm:max-w-none">
                                            <Link to={`/jugadores/${j.id}`} className="line-clamp-2 text-foreground hover:text-emerald-500">{nombre}</Link>
                                        </th>
                                        {COLUMNAS.map((c) => (
                                            <td key={c.id} className="px-3 py-3 text-right text-foreground whitespace-nowrap">{c.valor ? c.valor(e) : e[c.id]}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                    <p className="text-xs text-muted-foreground">
                        La asistencia y el esfuerzo (RPE, de 1 a 10) salen de las sesiones con asistencia guardada. Los demás datos, de los partidos con marcador.
                    </p>
                </>
            )}
        </div>
    );
}
