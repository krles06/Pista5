import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'pista5-recarga-version';
const loaders: (() => Promise<unknown>)[] = [];

/**
 * Carga una página solo al abrirla. Si falla porque se ha publicado una versión
 * nueva y el archivo antiguo ya no existe, recarga la web (como mucho una vez por minuto).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
    loaders.push(load);
    return lazy(() => load().catch((error) => {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
        if (!navigator.onLine || Date.now() - last < 60_000) throw error;
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return new Promise<never>(() => { });
    }));
}

/** Descarga el resto de páginas en segundo plano, para que cambiar de una a otra sea inmediato. */
export async function preloadPages() {
    for (const load of loaders) {
        await load().catch(() => { });
    }
}
