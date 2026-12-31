import { useMemo } from 'react';
import { cajaVista, dibujaPizarra, leerPizarra } from '@/lib/pizarra';
import { StorageImage } from '@/components/ui/storage-image';
import type { Ejercicio } from '@/lib/types-ejercicios';

export function PizarraView({ dato, className = '' }: { dato: unknown; className?: string }) {
    const pizarra = useMemo(() => leerPizarra(dato), [dato]);
    if (!pizarra) return null;
    return (
        <svg
            role="img"
            aria-label="Dibujo del ejercicio en la pizarra"
            viewBox={cajaVista(pizarra.pista, false).join(' ')}
            className={`bg-[#0f4a3a] ${className}`}
            dangerouslySetInnerHTML={{ __html: dibujaPizarra(pizarra) }}
        />
    );
}

type ConVisual = Pick<Ejercicio, 'url_imagen' | 'fichero_imagen' | 'pizarra'>;

/** Miniatura de un ejercicio: el dibujo si lo hay, si no la imagen y, si no, el hueco vacío. */
export function EjercicioVisual({ ejercicio, alt = '', className = '', vacio }: { ejercicio: ConVisual; alt?: string; className?: string; vacio: React.ReactNode }) {
    if (leerPizarra(ejercicio.pizarra)) return <PizarraView dato={ejercicio.pizarra} className="w-full h-full" />;
    const imagen = ejercicio.url_imagen || ejercicio.fichero_imagen;
    if (!imagen) return vacio;
    return <StorageImage path={imagen} bucket="ejercicios-imagenes" alt={alt} className={className} fallback={vacio} />;
}
