import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

interface Punto { id: string; fecha: string; objetivos: string | null; rpe: number }

const ANCHO = 320, ALTO = 132, IZQ = 22, DER = 12, ARR = 10, ABA = 20;
const dia = (fecha: string) => format(parseISO(fecha), 'd MMM', { locale: es });

/** Esfuerzo (RPE, 1-10) de las últimas sesiones. La sesión señalada se lee encima del gráfico. */
export function GraficoEsfuerzo({ puntos }: { puntos: Punto[] }) {
    const [elegido, setElegido] = useState<string | null>(null);
    const x = (i: number) => puntos.length === 1 ? (IZQ + ANCHO - DER) / 2 : IZQ + (i * (ANCHO - IZQ - DER)) / (puntos.length - 1);
    const y = (rpe: number) => ARR + ((10 - rpe) * (ALTO - ARR - ABA)) / 9;
    const paso = puntos.length > 1 ? x(1) - x(0) : ANCHO - IZQ;
    const actual = puntos.find((p) => p.id === elegido) ?? puntos[puntos.length - 1];

    return (
        <figure>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="font-medium text-foreground">Esfuerzo por sesión (RPE)</span>
                <span className="text-xs text-muted-foreground" aria-live="polite">
                    {dia(actual.fecha)}{actual.objetivos ? ` · ${actual.objetivos}` : ''}: <strong className="text-foreground">{actual.rpe}</strong>
                </span>
            </figcaption>
            <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="mt-2 w-full" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setElegido(null); }}>
                {[1, 5, 10].map((n) => (
                    <g key={n}>
                        <line x1={IZQ} x2={ANCHO - DER} y1={y(n)} y2={y(n)} className="stroke-border" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                        <text x={IZQ - 6} y={y(n) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">{n}</text>
                    </g>
                ))}
                <polyline points={puntos.map((p, i) => `${x(i)},${y(p.rpe)}`).join(' ')} fill="none" className="stroke-emerald-500" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <line x1={x(puntos.indexOf(actual))} x2={x(puntos.indexOf(actual))} y1={ARR} y2={ALTO - ABA} className="stroke-muted-foreground" strokeWidth={1} opacity={elegido ? 0.5 : 0} vectorEffect="non-scaling-stroke" />
                {puntos.map((p, i) => (
                    <circle key={p.id} cx={x(i)} cy={y(p.rpe)} r={p === actual ? 5 : 3.5} className="fill-emerald-500 stroke-card" strokeWidth={1.5} />
                ))}
                {puntos.map((p, i) => (
                    <rect
                        key={p.id}
                        x={x(i) - paso / 2} y={0} width={paso} height={ALTO} fill="transparent"
                        tabIndex={0} role="img" aria-label={`${dia(p.fecha)}: esfuerzo ${p.rpe}`}
                        className="outline-none"
                        onPointerEnter={() => setElegido(p.id)} onPointerDown={() => setElegido(p.id)} onFocus={() => setElegido(p.id)}
                    />
                ))}
                <text x={x(0)} y={ALTO - 5} textAnchor={puntos.length > 1 ? 'start' : 'middle'} className="fill-muted-foreground text-[9px]">{dia(puntos[0].fecha)}</text>
                {puntos.length > 1 && <text x={ANCHO - DER} y={ALTO - 5} textAnchor="end" className="fill-muted-foreground text-[9px]">{dia(puntos[puntos.length - 1].fecha)}</text>}
            </svg>
        </figure>
    );
}
