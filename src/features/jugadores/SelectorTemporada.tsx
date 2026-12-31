import { useTemporadas } from '@/hooks/useTemporadas';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function SelectorTemporada({ valor, onCambio }: { valor: string; onCambio: (id: string) => void }) {
    const { data: temporadas } = useTemporadas();
    return (
        <Select value={valor} onValueChange={onCambio}>
            <SelectTrigger aria-label="Temporada" className="w-full sm:w-64 bg-card border-border"><SelectValue placeholder="Temporada" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
                <SelectItem value="all">Todas las temporadas</SelectItem>
                {temporadas?.map((t) => <SelectItem key={t.id} value={t.id}>{t.equipo} - {t.temporada}</SelectItem>)}
            </SelectContent>
        </Select>
    );
}
