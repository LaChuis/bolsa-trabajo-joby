/**
 * Formateador de fecha determinista y a prueba de hidratación SSR / Cliente.
 * Evita discrepancias de formato de mes (ej. "sept" en Node vs "sep" en navegador).
 */
const MESES_ABR = [
    "ene", "feb", "mar", "abr", "may", "jun",
    "jul", "ago", "sep", "oct", "nov", "dic"
];

export function formatearMesAnio(fecha: Date | string | null | undefined): string {
    if (!fecha) return "";
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return "";
    // Usamos getUTCMonth y getUTCFullYear para garantizar coherencia exacta en SSR y CSR
    return `${MESES_ABR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
