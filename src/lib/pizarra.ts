// Pizarra táctica: modelo y dibujo en SVG. Sin dependencias: también lo usa la función generar-pdf-sesion.
// Las coordenadas son metros sobre una pista de 40x20; la media pista es la mitad derecha (x de 20 a 40).

export type TipoPieza = 'jugador' | 'rival' | 'portero' | 'balon' | 'cono' | 'porteria';
export type TipoFlecha = 'pase' | 'carrera' | 'conduccion';

export interface Pieza { id: string; t: TipoPieza; x: number; y: number; n?: number; r?: number }
export interface Flecha { id: string; t: TipoFlecha; x1: number; y1: number; x2: number; y2: number }
export interface Pizarra { v: 1; pista: 'completa' | 'media'; piezas: Pieza[]; flechas: Flecha[] }

export const PIZARRA_VACIA: Pizarra = { v: 1, pista: 'completa', piezas: [], flechas: [] };
export const MAX_ELEMENTOS = 150;
export const RADIO: Record<TipoPieza, number> = { jugador: 1.15, rival: 1.15, portero: 1.15, balon: 0.6, cono: 0.75, porteria: 1.5 };

const TIPOS_FLECHA: TipoFlecha[] = ['pase', 'carrera', 'conduccion'];
const COLOR = { jugador: '#2563eb', rival: '#dc2626', portero: '#facc15' };
const TEMAS = {
    pista: { fondo: '#0f4a3a', linea: '#d1fae5', flecha: '#ffffff' },
    papel: { fondo: '#ffffff', linea: '#777777', flecha: '#111111' },
};

const redondea = (n: number) => Math.round(n * 100) / 100;
const limita = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Mantiene un punto dentro de la pista. */
export function dentro(pista: Pizarra['pista'], x: number, y: number) {
    return { x: redondea(limita(x, pista === 'media' ? 20 : 0, 40)), y: redondea(limita(y, 0, 20)) };
}

export function estaVacia(p: Pizarra) {
    return p.piezas.length === 0 && p.flechas.length === 0;
}

/** Valida lo que llega de la base de datos: solo deja tipos conocidos y números. Devuelve null si no hay dibujo. */
export function leerPizarra(dato: unknown): Pizarra | null {
    if (!dato || typeof dato !== 'object') return null;
    const d = dato as Record<string, unknown>;
    const pista = d.pista === 'media' ? 'media' : 'completa';
    const lista = (v: unknown) => (Array.isArray(v) ? v : []).filter((e) => e && typeof e === 'object').slice(0, MAX_ELEMENTOS);
    const num = (...v: unknown[]) => v.every((n) => typeof n === 'number' && Number.isFinite(n));

    const piezas = lista(d.piezas)
        .filter((p) => Object.hasOwn(RADIO, String(p.t)) && num(p.x, p.y))
        .map((p, i): Pieza => ({
            id: `p${i}`,
            t: p.t,
            ...dentro(pista, p.x, p.y),
            ...(num(p.n) ? { n: limita(Math.round(p.n), 0, 99) } : {}),
            ...(num(p.r) ? { r: (((Math.round(p.r / 90) * 90) % 360) + 360) % 360 } : {}),
        }));
    const flechas = lista(d.flechas)
        .filter((f) => TIPOS_FLECHA.includes(f.t) && num(f.x1, f.y1, f.x2, f.y2))
        .map((f, i): Flecha => {
            const a = dentro(pista, f.x1, f.y1), b = dentro(pista, f.x2, f.y2);
            return { id: `f${i}`, t: f.t, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
        });

    const p: Pizarra = { v: 1, pista, piezas, flechas };
    return estaVacia(p) ? null : p;
}

/** De metros a posición en pantalla. En vertical la pista se gira para aprovechar el móvil. */
export function aPantalla(x: number, y: number, vertical: boolean) {
    return vertical ? { x: y, y: 40 - x } : { x, y };
}
export function aMetros(x: number, y: number, vertical: boolean) {
    return vertical ? { x: 40 - y, y: x } : { x, y };
}

export function cajaVista(pista: Pizarra['pista'], vertical: boolean) {
    const x0 = pista === 'media' ? 19 : -1.6;
    const largo = 41.6 - x0;
    return vertical ? [-1, -1.6, 22, largo] : [x0, -1, largo, 22];
}

function dibujaPista(pista: Pizarra['pista'], linea: string, vertical: boolean) {
    const area = (lado: 'izq' | 'der') => lado === 'izq'
        ? '<path d="M0 2.5A6 6 0 0 1 6 8.5V11.5A6 6 0 0 1 0 17.5"/><path d="M0 8.5H-1V11.5H0"/><circle cx="6" cy="10" r=".12"/><circle cx="10" cy="10" r=".12"/>'
        : '<path d="M40 2.5A6 6 0 0 0 34 8.5V11.5A6 6 0 0 0 40 17.5"/><path d="M40 8.5H41V11.5H40"/><circle cx="34" cy="10" r=".12"/><circle cx="30" cy="10" r=".12"/>';
    const campo = pista === 'media'
        ? `<path d="M20 0H40V20H20Z"/><path d="M20 7A3 3 0 0 1 20 13"/>${area('der')}`
        : `<path d="M0 0H40V20H0Z"/><path d="M20 0V20"/><circle cx="20" cy="10" r="3"/><circle cx="20" cy="10" r=".12"/>${area('izq')}${area('der')}`;
    return `<g fill="none" stroke="${linea}" stroke-width=".14" opacity=".75"${vertical ? ' transform="matrix(0 -1 1 0 0 40)"' : ''}>${campo}</g>`;
}

function dibujaPieza(p: Pieza, linea: string, vertical: boolean) {
    const { x, y } = aPantalla(p.x, p.y, vertical);
    const en = `transform="translate(${redondea(x)} ${redondea(y)})"`;
    switch (p.t) {
        case 'balon':
            return `<g ${en}><circle r=".6" fill="#fff" stroke="#111" stroke-width=".14"/><circle r=".2" fill="#111"/></g>`;
        case 'cono':
            return `<path ${en} d="M0 -.75L.7 .6H-.7Z" fill="#f97316" stroke="#7c2d12" stroke-width=".1" stroke-linejoin="round"/>`;
        case 'porteria':
            return `<g ${en}><path transform="rotate(${(p.r ?? 0) - (vertical ? 90 : 0)})" d="M0 -1.5H1V1.5H0M.5 -1.5V1.5M0 -.75H1M0 0H1M0 .75H1" fill="none" stroke="${linea}" stroke-width=".16"/></g>`;
        default: {
            const texto = p.t === 'portero' ? 'P' : p.n ?? '';
            return `<g ${en}><circle r="1.15" fill="${COLOR[p.t]}" stroke="${p.t === 'portero' ? '#713f12' : '#fff'}" stroke-width=".14"/>`
                + `<text y=".47" text-anchor="middle" font-family="Arial,sans-serif" font-size="1.3" font-weight="700" fill="${p.t === 'portero' ? '#111' : '#fff'}">${texto}</text></g>`;
        }
    }
}

function dibujaFlecha(f: Flecha, piezas: Pieza[], color: string, vertical: boolean) {
    let largo = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
    if (largo < 0.3) return '';
    const a = aPantalla(f.x1, f.y1, vertical), b = aPantalla(f.x2, f.y2, vertical);
    const ux = (b.x - a.x) / largo, uy = (b.y - a.y) / largo;
    // Si termina sobre una pieza, la punta se queda en el borde para que se vea
    const destino = piezas.find((p) => Math.hypot(p.x - f.x2, p.y - f.y2) < RADIO[p.t]);
    if (destino) largo = Math.max(0.8, largo - RADIO[destino.t] - 0.15);

    const punto = (d: number, lado = 0) => `${redondea(a.x + ux * d - uy * lado)} ${redondea(a.y + uy * d + ux * lado)}`;
    const fin = Math.max(0, largo - 0.7);
    let trazo = `M${punto(0)}L${punto(fin)}`;
    if (f.t === 'conduccion') {
        const recto = Math.max(0, fin - 0.5);
        trazo = `M${punto(0)}`;
        for (let d = 0.2; d < recto; d += 0.2) trazo += `L${punto(d, Math.sin((d / 1.6) * 2 * Math.PI) * 0.4)}`;
        trazo += `L${punto(fin)}`;
    }
    return `<path d="${trazo}" fill="none" stroke="${color}" stroke-width=".22" stroke-linejoin="round"${f.t === 'pase' ? ' stroke-dasharray=".7 .45"' : ''}/>`
        + `<path d="M${punto(largo)}L${punto(largo - 0.95, 0.5)}L${punto(largo - 0.95, -0.5)}Z" fill="${color}"/>`;
}

/** Contenido del SVG, sin la etiqueta exterior. Recibe siempre datos que han pasado por leerPizarra o por el editor. */
export function dibujaPizarra(p: Pizarra, { tema = 'pista', vertical = false }: { tema?: keyof typeof TEMAS; vertical?: boolean } = {}) {
    const c = TEMAS[tema];
    const [x, y, w, h] = cajaVista(p.pista, vertical);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.fondo}"/>`
        + dibujaPista(p.pista, c.linea, vertical)
        + p.flechas.map((f) => dibujaFlecha(f, p.piezas, c.flecha, vertical)).join('')
        + p.piezas.map((e) => dibujaPieza(e, c.linea, vertical)).join('');
}
