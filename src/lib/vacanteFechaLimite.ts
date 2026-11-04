import {
    compararFechas, esFechaCalendario, formatearFechaCalendario, instanteDeFechaGuardada, mananaEnChetumal,
    type FechaCalendario,
} from "@/lib/fechasChetumal"

/** Fecha mínima de cierre de una vacante: mañana en Chetumal, "AAAA-MM-DD" (DEC-061). */
export function getMinimaFechaCierreVacanteString(ahora: Date = new Date()): FechaCalendario {
    return mananaEnChetumal(ahora)
}

/** La fecha elegida debe ser real y como mínimo mañana en Chetumal (hoy y antes no son válidos). */
export function esFechaCierreVacanteValida(fecha: string, ahora: Date = new Date()): boolean {
    if (!fecha || !esFechaCalendario(fecha)) return false
    return compararFechas(fecha, mananaEnChetumal(ahora)) >= 0
}

/** Cómo se guarda la fecha límite: las 00:00:00.000Z de la fecha elegida (se lee en UTC). */
export function fechaLimiteParaGuardar(fecha: FechaCalendario): Date {
    return instanteDeFechaGuardada(fecha)
}

/**
 * Aviso de la hora oficial junto a la fecha límite (RN-VAC-04, precisión de 2026-11-03):
 * "Recibe postulaciones hasta el 10 de noviembre, 23:59 (hora de Chetumal)".
 */
export function textoCierrePostulaciones(fecha: FechaCalendario): string {
    return `Recibe postulaciones hasta el ${formatearFechaCalendario(fecha, "diaMesLargo")}, 23:59 (hora de Chetumal)`
}

/** Para cuando aún no hay una fecha válida elegida en el formulario. */
export const TEXTO_CIERRE_POSTULACIONES_SIN_FECHA =
    "Recibe postulaciones hasta las 23:59 de esa fecha (hora de Chetumal)"
