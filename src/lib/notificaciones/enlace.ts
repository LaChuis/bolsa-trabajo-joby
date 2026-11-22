/** Una ruta de Joby (`/empresa/inicio`), no un enlace externo ni un `//otro-sitio`. */
export function esRutaInterna(enlace: string): boolean {
    return enlace.startsWith("/") && !enlace.startsWith("//");
}

/**
 * Abre el enlace de un aviso. Las rutas de Joby van con el router; un `mailto:` (las consultas de soporte que ve el
 * admin en su campana, KAN-43) o un enlace absoluto, con el navegador. Cualquier otro esquema se ignora.
 */
export function abrirEnlaceNotificacion(enlace: string | null | undefined, navegar: (ruta: string) => void): void {
    if (!enlace) return;
    if (esRutaInterna(enlace)) {
        navegar(enlace);
        return;
    }
    if (/^(mailto:|https?:\/\/)/i.test(enlace)) window.location.assign(enlace);
}
