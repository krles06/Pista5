import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';

import { useCopiarSesiones, useMicrociclosDestino, type MicrocicloDestino } from '@/hooks/useCopiarSesiones';
import { useSesiones } from '@/hooks/useSesiones';
import type { SesionWithEjercicios } from '@/lib/types-sesiones';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const dia = (fecha: string) => parseISO(fecha.slice(0, 10));
const lunes = (fecha: string) => startOfWeek(dia(fecha), { weekStartsOn: 1 });
const incluye = (m: MicrocicloDestino, fecha: string) => fecha >= m.fecha_inicio && fecha <= m.fecha_fin;
const etiqueta = (m: MicrocicloDestino) =>
    `${m.nombre} · ${format(dia(m.fecha_inicio), 'd MMM', { locale: es })} – ${format(dia(m.fecha_fin), 'd MMM', { locale: es })}`;

function SelectorMicrociclo({ opciones, valor, onCambio }: { opciones: MicrocicloDestino[]; valor?: string; onCambio: (id: string) => void }) {
    return (
        <Select value={valor ?? ''} onValueChange={onCambio}>
            <SelectTrigger id="destino" className="w-full bg-card border-border"><SelectValue placeholder="Elige una semana" /></SelectTrigger>
            <SelectContent className="bg-card border-border max-h-72">
                {opciones.map((m) => <SelectItem key={m.id} value={m.id}>{etiqueta(m)}</SelectItem>)}
            </SelectContent>
        </Select>
    );
}

interface Props {
    onCerrar: () => void;
    /** Una sesión suelta, a la fecha que se elija… */
    sesion?: SesionWithEjercicios;
    /** …o todas las de un microciclo, conservando el día de la semana. */
    semana?: { id: string; fecha_inicio: string; sesiones: SesionWithEjercicios[] };
}

export function CopiarSesionesDialog({ onCerrar, sesion, semana }: Props) {
    const navigate = useNavigate();
    const copiar = useCopiarSesiones();
    const { data: microciclos, isLoading, isError } = useMicrociclosDestino();

    const [fecha, setFecha] = useState(() => (sesion ? iso(addDays(dia(sesion.fecha), 7)) : ''));
    const [elegido, setElegido] = useState<string>();

    const opciones = (microciclos ?? []).filter((m) => (semana ? m.id !== semana.id : incluye(m, fecha)));
    const destino = opciones.find((m) => m.id === elegido)
        ?? (semana ? opciones.find((m) => m.fecha_inicio > semana.fecha_inicio) : opciones[0]);

    const { data: yaHay } = useSesiones(destino?.id);

    const salto = semana && destino ? differenceInCalendarDays(lunes(destino.fecha_inicio), lunes(semana.fecha_inicio)) : 0;
    const todas = semana
        ? semana.sesiones.map((s) => ({ sesion: s, fecha: iso(addDays(dia(s.fecha), salto)) }))
        : sesion ? [{ sesion, fecha }] : [];
    const copias = destino ? todas.filter((c) => incluye(destino, c.fecha)) : [];

    const confirmar = async () => {
        if (!destino || copias.length === 0) return;
        try {
            const [id] = await copiar.mutateAsync({ copias, destino });
            toast.success(copias.length === 1 ? 'Sesión copiada' : `${copias.length} sesiones copiadas`);
            onCerrar();
            navigate(semana ? `/sesiones/${destino.id}` : `/sesiones/${id}/ver`);
        } catch (e) {
            toast.error('No se ha podido copiar: ' + (e as Error).message);
        }
    };

    return (
        <Dialog open onOpenChange={(abierto) => { if (!abierto && !copiar.isPending) onCerrar(); }}>
            <DialogContent className="bg-background border-border text-foreground sm:max-w-[440px]">
                <DialogHeader>
                    <DialogTitle>{semana ? 'Copiar semana' : 'Duplicar sesión'}</DialogTitle>
                    <DialogDescription>
                        Se copian los datos y los ejercicios. La asistencia y el análisis táctico, no.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {sesion && (
                        <div className="space-y-2">
                            <Label htmlFor="fecha-copia">Nueva fecha</Label>
                            <Input id="fecha-copia" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="bg-card border-border [color-scheme:dark]" />
                        </div>
                    )}

                    {isLoading ? (
                        <p className="text-sm text-muted-foreground">Cargando semanas...</p>
                    ) : isError ? (
                        <p className="text-sm text-red-400">No se han podido cargar tus semanas. Cierra e inténtalo de nuevo.</p>
                    ) : opciones.length === 0 ? (
                        <p className="text-sm text-amber-500">
                            {semana ? 'No tienes otra semana a la que copiar. Crea antes un microciclo en Planificación.'
                                : fecha ? 'Ningún microciclo incluye esa fecha. Elige otra o crea antes el microciclo en Planificación.' : 'Elige una fecha.'}
                        </p>
                    ) : semana || opciones.length > 1 ? (
                        <div className="space-y-2">
                            <Label htmlFor="destino">{semana ? 'Copiar a' : 'Semana'}</Label>
                            <SelectorMicrociclo opciones={opciones} valor={destino?.id} onCambio={setElegido} />
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">Se añadirá a {etiqueta(opciones[0])}.</p>
                    )}

                    {semana && destino && (
                        <ul className="max-h-56 overflow-y-auto divide-y divide-border rounded-lg border border-border text-sm">
                            {todas.map((c) => {
                                const cabe = incluye(destino, c.fecha);
                                return (
                                    <li key={c.sesion.id} className={`flex items-center justify-between gap-3 px-3 py-2 ${cabe ? '' : 'text-muted-foreground'}`}>
                                        <span className="truncate">{c.sesion.objetivos || 'Sesión'}</span>
                                        <span className="shrink-0 text-xs">{cabe ? format(dia(c.fecha), 'EEE d MMM', { locale: es }) : 'Fuera de la semana'}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    {destino && semana && copias.length < todas.length && (
                        <p className="text-xs text-amber-500">Las sesiones que caen fuera de las fechas de esa semana no se copian.</p>
                    )}
                    {destino && !!yaHay?.length && (
                        <p className="text-xs text-amber-500">
                            Esa semana ya tiene {yaHay.length === 1 ? '1 sesión' : `${yaHay.length} sesiones`}. No se borra nada: la copia se añade.
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onCerrar} disabled={copiar.isPending}>Cancelar</Button>
                    <Button onClick={confirmar} disabled={!destino || copias.length === 0 || copiar.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                        <Copy className="mr-2 h-4 w-4" />
                        {copiar.isPending ? 'Copiando...' : semana && copias.length > 1 ? `Copiar ${copias.length} sesiones` : 'Copiar sesión'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
