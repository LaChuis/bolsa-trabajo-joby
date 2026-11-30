import { createHash } from "node:crypto";
import { diasEntre, fechaEnChetumal, hoyEnChetumal, type FechaCalendario } from "@/lib/fechasChetumal";

// DEC-092 (PM, 2026-11-29): la última constancia validada se conserva mientras exista la cuenta, con su huella. En la
// ficha se ve hace cuánto la subió la empresa y, a los 3 meses, un aviso. Pedir otra sigue siendo manual («Solicitar
// nuevos cambios» con «Pedir también una constancia fiscal nueva»). Joby no lee la fecha impresa en el PDF.

export const MESES_AVISO_CONSTANCIA = 3;

/** SHA-256 del PDF: prueba cuál documento se revisó, aunque después se reemplace. */
export function huellaConstancia(archivoBase64: string): string {
    return createHash("sha256").update(Buffer.from(archivoBase64, "base64")).digest("hex");
}

function diasDelMes(anio: number, mes: number): number {
    return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/**
 * Meses completos de calendario entre dos fechas («2026-08-30» a «2026-11-29» son 2). A fin de mes cuenta el último día:
 * del 31 de agosto al 30 de noviembre son 3.
 */
export function mesesCompletos(desde: FechaCalendario, hasta: FechaCalendario): number {
    const [anioDesde, mesDesde, diaDesde] = desde.split("-").map(Number);
    const [anioHasta, mesHasta, diaHasta] = hasta.split("-").map(Number);
    const mesIncompleto = diaHasta < Math.min(diaDesde, diasDelMes(anioHasta, mesHasta));
    const meses = (anioHasta - anioDesde) * 12 + (mesHasta - mesDesde) - (mesIncompleto ? 1 : 0);
    return Math.max(0, meses);
}

export type AntiguedadConstancia = { texto: string; vieja: boolean };

/** Hace cuánto la subió, en días de Chetumal (DEC-061), y si ya pasaron 3 meses. Textos provisionales. */
export function antiguedadConstancia(subidaAt: Date, ahora: Date = new Date()): AntiguedadConstancia {
    const desde = fechaEnChetumal(subidaAt);
    const hoy = hoyEnChetumal(ahora);
    const meses = mesesCompletos(desde, hoy);
    if (meses >= 1) {
        return { texto: `Subida hace ${meses} ${meses === 1 ? "mes" : "meses"}`, vieja: meses >= MESES_AVISO_CONSTANCIA };
    }
    const dias = Math.max(0, diasEntre(desde, hoy));
    if (dias === 0) return { texto: "Subida hoy", vieja: false };
    return { texto: `Subida hace ${dias} ${dias === 1 ? "día" : "días"}`, vieja: false };
}
