import { useEffect, useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import { toast } from 'sonner';
import { Check, Hand, RotateCw, Trash2, Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    MAX_ELEMENTOS, PIZARRA_VACIA, RADIO,
    aMetros, aPantalla, cajaVista, dentro, dibujaPizarra, estaVacia,
    type Flecha, type Pieza, type Pizarra, type TipoFlecha, type TipoPieza,
} from '@/lib/pizarra';

type Herramienta = 'mover' | TipoPieza | TipoFlecha;

const PIEZAS: [TipoPieza, string][] = [
    ['jugador', 'Jugador'], ['rival', 'Rival'], ['portero', 'Portero'], ['balon', 'Balón'], ['cono', 'Cono'], ['porteria', 'Portería'],
];
const FLECHAS: [TipoFlecha, string][] = [['pase', 'Pase'], ['carrera', 'Carrera'], ['conduccion', 'Conducción']];

const esFlecha = (h: Herramienta): h is TipoFlecha => FLECHAS.some(([t]) => t === h);
const llevaNumero = (p?: Pieza) => p?.t === 'jugador' || p?.t === 'rival';

type Punto = { x: number; y: number };
type Gesto = { antes: Pizarra; desde: Punto; mover: (d: Punto, p: Punto) => Pizarra };

function distanciaASegmento(p: Punto, f: Flecha) {
    const dx = f.x2 - f.x1, dy = f.y2 - f.y1;
    const t = Math.min(1, Math.max(0, ((p.x - f.x1) * dx + (p.y - f.y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - f.x1 - t * dx, p.y - f.y1 - t * dy);
}

function Icono({ tipo }: { tipo: TipoPieza | TipoFlecha }) {
    const p: Pizarra = esFlecha(tipo)
        ? { ...PIZARRA_VACIA, flechas: [{ id: 'i', t: tipo, x1: 17.4, y1: 10, x2: 22.6, y2: 10 }] }
        : { ...PIZARRA_VACIA, piezas: [{ id: 'i', t: tipo, x: tipo === 'porteria' ? 19.5 : 20, y: 10, n: 1 }] };
    // Se recorta el propio dibujo para que el icono sea idéntico a lo que se coloca
    const html = dibujaPizarra(p).replace(/<g fill="none"[^>]*opacity[\s\S]*?<\/g>/, '').replace(/^<rect[^>]*>/, '');
    return <svg viewBox="17 8 6 4" className="h-6 w-9" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />;
}

interface Props {
    inicial: Pizarra | null;
    onGuardar: (p: Pizarra | null) => void;
    onCerrar: () => void;
}

export function PizarraEditor({ inicial, onGuardar, onCerrar }: Props) {
    const [pizarra, setPizarra] = useState<Pizarra>(inicial ?? PIZARRA_VACIA);
    const [historial, setHistorial] = useState<Pizarra[]>([]);
    const [herramienta, setHerramienta] = useState<Herramienta>(inicial ? 'mover' : 'jugador');
    const [seleccion, setSeleccion] = useState<string | null>(null);
    const [vertical, setVertical] = useState(() => window.innerHeight > window.innerWidth);
    const svgRef = useRef<SVGSVGElement>(null);
    const gesto = useRef<Gesto | null>(null);

    useEffect(() => {
        const alCambiar = () => setVertical(window.innerHeight > window.innerWidth);
        window.addEventListener('resize', alCambiar);
        return () => window.removeEventListener('resize', alCambiar);
    }, []);

    const pieza = pizarra.piezas.find((p) => p.id === seleccion);
    const flecha = pizarra.flechas.find((f) => f.id === seleccion);

    const aplicar = (nueva: Pizarra) => {
        setHistorial((h) => [...h.slice(-49), pizarra]);
        setPizarra(nueva);
    };
    const deshacer = () => {
        if (!historial.length || gesto.current) return;
        setPizarra(historial[historial.length - 1]);
        setHistorial(historial.slice(0, -1));
        setSeleccion(null);
    };
    const borrar = () => {
        if (!seleccion) return;
        aplicar({ ...pizarra, piezas: pizarra.piezas.filter((p) => p.id !== seleccion), flechas: pizarra.flechas.filter((f) => f.id !== seleccion) });
        setSeleccion(null);
    };
    const cambiarPieza = (cambio: Partial<Pieza>) =>
        aplicar({ ...pizarra, piezas: pizarra.piezas.map((p) => (p.id === seleccion ? { ...p, ...cambio } : p)) });

    const cambiarPista = (pista: Pizarra['pista']) => {
        if (pista === pizarra.pista) return;
        const fuera = pizarra.piezas.some((p) => p.x < 20) || pizarra.flechas.some((f) => f.x1 < 20 || f.x2 < 20);
        if (pista === 'media' && fuera) {
            toast.info(`La media pista es la mitad ${vertical ? 'de arriba' : 'derecha'}. Mueve o borra antes lo que hay en la otra mitad.`);
            return;
        }
        aplicar({ ...pizarra, pista });
    };

    const cerrar = () => {
        if (historial.length && !window.confirm('¿Salir sin guardar los cambios del dibujo?')) return;
        onCerrar();
    };

    /** Posición del puntero en metros y cuántos metros mide un píxel. */
    const leerPuntero = (e: React.PointerEvent) => {
        const m = svgRef.current!.getScreenCTM()!;
        return { ...aMetros((e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d, vertical), metrosPorPx: 1 / m.a };
    };

    const alPulsar = (e: React.PointerEvent<SVGSVGElement>) => {
        if (gesto.current || e.button !== 0) return;
        const { metrosPorPx, ...p } = leerPuntero(e);
        const margen = 20 * metrosPorPx; // zona cómoda para el dedo
        const pista = pizarra.pista;
        const empezar = (mover: Gesto['mover']) => {
            svgRef.current!.setPointerCapture(e.pointerId);
            gesto.current = { antes: pizarra, desde: p, mover };
        };
        const lleno = pizarra.piezas.length + pizarra.flechas.length >= MAX_ELEMENTOS;

        if (esFlecha(herramienta)) {
            if (lleno) { toast.info(`El dibujo admite hasta ${MAX_ELEMENTOS} elementos.`); return; }
            const id = crypto.randomUUID();
            const cerca = pizarra.piezas.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < RADIO[q.t]);
            const a = cerca ?? dentro(pista, p.x, p.y);
            setSeleccion(null);
            empezar((_, q) => {
                const b = dentro(pista, q.x, q.y);
                if (Math.hypot(b.x - a.x, b.y - a.y) < 1) return pizarra;
                return { ...pizarra, flechas: [...pizarra.flechas, { id, t: herramienta, x1: a.x, y1: a.y, x2: b.x, y2: b.y }] };
            });
            return;
        }

        // Extremos de la flecha seleccionada
        if (flecha && herramienta === 'mover') {
            const extremo = ([['x1', 'y1'], ['x2', 'y2']] as const).find(([kx, ky]) => Math.hypot(flecha[kx] - p.x, flecha[ky] - p.y) < margen);
            if (extremo) {
                empezar((_, q) => {
                    const b = dentro(pista, q.x, q.y);
                    return { ...pizarra, flechas: pizarra.flechas.map((f) => (f.id === flecha.id ? { ...f, [extremo[0]]: b.x, [extremo[1]]: b.y } : f)) };
                });
                return;
            }
        }

        // La pieza más cercana al dedo; al colocar piezas hay que acertar en ella para poder ponerlas juntas
        const tocada = pizarra.piezas
            .map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) }))
            .filter(({ q, d }) => d < (herramienta === 'mover' ? Math.max(RADIO[q.t], margen) : RADIO[q.t]))
            .sort((a, b) => a.d - b.d)[0]?.q;
        if (tocada) {
            setSeleccion(tocada.id);
            const unidas = (x: number, y: number) => Math.hypot(x - tocada.x, y - tocada.y) < RADIO[tocada.t];
            empezar((d) => {
                const b = dentro(pista, tocada.x + d.x, tocada.y + d.y);
                const mx = b.x - tocada.x, my = b.y - tocada.y;
                // Las flechas que salen o llegan a la pieza la acompañan
                return {
                    ...pizarra,
                    piezas: pizarra.piezas.map((q) => (q.id === tocada.id ? { ...q, ...b } : q)),
                    flechas: pizarra.flechas.map((f) => {
                        const a = unidas(f.x1, f.y1) ? dentro(pista, f.x1 + mx, f.y1 + my) : { x: f.x1, y: f.y1 };
                        const z = unidas(f.x2, f.y2) ? dentro(pista, f.x2 + mx, f.y2 + my) : { x: f.x2, y: f.y2 };
                        return { ...f, x1: a.x, y1: a.y, x2: z.x, y2: z.y };
                    }),
                };
            });
            return;
        }

        if (herramienta === 'mover') {
            const linea = pizarra.flechas.map((f) => ({ f, d: distanciaASegmento(p, f) })).filter(({ d }) => d < margen).sort((a, b) => a.d - b.d)[0]?.f;
            setSeleccion(linea?.id ?? null);
            if (linea) {
                const min = pista === 'media' ? 20 : 0;
                empezar((d) => {
                    // Se limita el desplazamiento, no cada extremo, para no deformar la flecha
                    const mx = Math.min(40 - Math.max(linea.x1, linea.x2), Math.max(min - Math.min(linea.x1, linea.x2), d.x));
                    const my = Math.min(20 - Math.max(linea.y1, linea.y2), Math.max(-Math.min(linea.y1, linea.y2), d.y));
                    return { ...pizarra, flechas: pizarra.flechas.map((f) => (f.id === linea.id ? { ...f, ...{ x1: f.x1 + mx, y1: f.y1 + my, x2: f.x2 + mx, y2: f.y2 + my } } : f)) };
                });
            }
            return;
        }

        if (lleno) { toast.info(`El dibujo admite hasta ${MAX_ELEMENTOS} elementos.`); return; }
        const usados = new Set(pizarra.piezas.filter((q) => q.t === herramienta).map((q) => q.n));
        let n = 1;
        while (usados.has(n)) n++;
        const nueva: Pieza = {
            id: crypto.randomUUID(), t: herramienta, ...dentro(pista, p.x, p.y),
            ...(herramienta === 'jugador' || herramienta === 'rival' ? { n: Math.min(n, 99) } : {}),
            ...(herramienta === 'porteria' ? { r: p.x < 20 ? 180 : 0 } : {}),
        };
        const poner = (q: Punto) => ({ ...pizarra, piezas: [...pizarra.piezas, { ...nueva, ...dentro(pista, q.x, q.y) }] });
        setSeleccion(nueva.id);
        setPizarra(poner(p));
        empezar((_, q) => poner(q));
    };

    const alMover = (e: React.PointerEvent) => {
        const g = gesto.current;
        if (!g) return;
        const p = leerPuntero(e);
        const d = { x: p.x - g.desde.x, y: p.y - g.desde.y };
        // Un toque con un pequeño temblor no debe mover nada
        if (Math.hypot(d.x, d.y) < 4 * p.metrosPorPx) return;
        setPizarra(g.mover(d, p));
    };

    const alSoltar = () => {
        const g = gesto.current;
        gesto.current = null;
        if (g && pizarra !== g.antes) setHistorial((h) => [...h.slice(-49), g.antes]);
    };

    const alTeclear = (e: React.KeyboardEvent) => {
        if (e.target instanceof HTMLInputElement) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); deshacer(); }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); borrar(); }
    };

    const boton = (h: Herramienta, texto: string, icono: React.ReactNode) => (
        <button
            key={h}
            type="button"
            aria-pressed={herramienta === h}
            onClick={() => { setHerramienta(h); setSeleccion(null); }}
            className={`flex flex-col items-center justify-center gap-0.5 h-14 lg:w-20 rounded-lg border text-[11px] font-medium transition-colors ${herramienta === h ? 'border-emerald-500 bg-emerald-500/20 text-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}
        >
            {icono}
            {texto}
        </button>
    );

    const marca = pieza && aPantalla(pieza.x, pieza.y, vertical);
    const extremos = flecha && [aPantalla(flecha.x1, flecha.y1, vertical), aPantalla(flecha.x2, flecha.y2, vertical)];

    return (
        <Dialog.Root open onOpenChange={(abierto) => { if (!abierto) cerrar(); }}>
            <Dialog.Portal>
                <Dialog.Content
                    aria-describedby={undefined}
                    onKeyDown={alTeclear}
                    onInteractOutside={(e) => e.preventDefault()}
                    className="fixed inset-0 z-50 h-dvh bg-background flex flex-col gap-2 p-2 sm:p-4 outline-none"
                >
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="ghost" size="icon" onClick={cerrar} aria-label="Cerrar sin guardar"><X className="h-5 w-5" /></Button>
                        <Dialog.Title className="flex-1 text-lg font-bold text-foreground truncate">Pizarra</Dialog.Title>
                        <Button type="button" onClick={() => onGuardar(estaVacia(pizarra) ? null : pizarra)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <Check className="mr-1 h-4 w-4" /> Listo
                        </Button>
                    </div>

                    <div className="grid grid-cols-5 landscape:grid-cols-10 lg:!flex lg:justify-center gap-1.5">
                        {boton('mover', 'Mover', <Hand className="h-6 w-6" />)}
                        {PIEZAS.map(([t, texto]) => boton(t, texto, <Icono tipo={t} />))}
                        {FLECHAS.map(([t, texto]) => boton(t, texto, <Icono tipo={t} />))}
                    </div>

                    <div className="flex items-center gap-1.5 h-10">
                        <div className="flex rounded-lg border border-border p-0.5 mr-auto">
                            {(['completa', 'media'] as const).map((t) => (
                                <button key={t} type="button" aria-pressed={pizarra.pista === t} onClick={() => cambiarPista(t)}
                                    className={`px-2.5 h-8 rounded-md text-xs font-medium ${pizarra.pista === t ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}>
                                    {t === 'completa' ? 'Completa' : 'Media'}
                                </button>
                            ))}
                        </div>
                        {llevaNumero(pieza) && (
                            <input
                                key={pieza!.id}
                                aria-label="Número del jugador"
                                inputMode="numeric"
                                value={pieza!.n ?? ''}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                    const cifras = e.target.value.replace(/\D/g, '').slice(0, 2);
                                    cambiarPieza({ n: cifras ? Number(cifras) : undefined });
                                }}
                                className="h-9 w-12 rounded-md border border-border bg-card text-center text-base text-foreground"
                            />
                        )}
                        {pieza?.t === 'porteria' && (
                            <Button type="button" variant="outline" size="icon" onClick={() => cambiarPieza({ r: ((pieza.r ?? 0) + 90) % 360 })} aria-label="Girar portería"><RotateCw className="h-4 w-4" /></Button>
                        )}
                        <Button type="button" variant="outline" size="icon" disabled={!seleccion} onClick={borrar} aria-label="Borrar lo seleccionado"><Trash2 className="h-4 w-4" /></Button>
                        <Button type="button" variant="outline" size="icon" disabled={!historial.length} onClick={deshacer} aria-label="Deshacer"><Undo2 className="h-4 w-4" /></Button>
                        <Button type="button" variant="ghost" size="sm" disabled={estaVacia(pizarra)} onClick={() => { aplicar({ ...pizarra, piezas: [], flechas: [] }); setSeleccion(null); }}>Vaciar</Button>
                    </div>

                    <svg
                        ref={svgRef}
                        data-testid="pizarra"
                        viewBox={cajaVista(pizarra.pista, vertical).join(' ')}
                        className={`flex-1 min-h-0 w-full touch-none select-none ${herramienta === 'mover' ? 'cursor-grab' : 'cursor-crosshair'}`}
                        onPointerDown={alPulsar}
                        onPointerMove={alMover}
                        onPointerUp={alSoltar}
                        onPointerCancel={alSoltar}
                    >
                        <g dangerouslySetInnerHTML={{ __html: dibujaPizarra(pizarra, { vertical }) }} />
                        {marca && <circle cx={marca.x} cy={marca.y} r={RADIO[pieza!.t] + 0.4} fill="none" stroke="#34d399" strokeWidth=".18" strokeDasharray=".5 .3" />}
                        {extremos?.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".55" fill="#34d399" fillOpacity=".5" stroke="#34d399" strokeWidth=".15" />)}
                    </svg>

                    <p className="text-center text-xs text-muted-foreground">
                        {herramienta === 'mover' ? 'Toca un elemento para moverlo, borrarlo o cambiarlo.'
                            : esFlecha(herramienta) ? 'Arrastra sobre la pista para dibujar la flecha.'
                                : 'Toca la pista para colocar. Puedes poner varios seguidos.'}
                    </p>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
