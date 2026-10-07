import { EstatusPostulacion } from "@prisma/client";

export const DIAS_VISIBLES_ESTADO_TERMINAL = 30;

const DIAS_DESDE_CREACION = (fecha: Date, ahora: Date) =>
    (ahora.getTime() - fecha.getTime()) / (1000 * 60 * 60 * 24);

export const postulacionesVisibles = (postulacion: {
    estatus: EstatusPostulacion;
    canceladaAt: Date | null;
    resueltaAt: Date | null;
    createdAt: Date;
}, ahora: Date = new Date()): boolean => {
    if (postulacion.estatus !== EstatusPostulacion.CANCELADA && postulacion.estatus !== EstatusPostulacion.RECHAZADA) {
        return true;
    }
    const fechaCierre = postulacion.canceladaAt ?? postulacion.resueltaAt ?? postulacion.createdAt;
    return DIAS_DESDE_CREACION(fechaCierre, ahora) <= DIAS_VISIBLES_ESTADO_TERMINAL;
};

/**
 * Regla D01 y D04: una candidatura es visible para la empresa cuando no está
 * cancelada y ya terminó su periodo de gracia de 5 minutos.
 * `editableHasta` es no nulo en el esquema; no hay sustitutos por fecha de creación.
 */
export function esCandidaturaVisibleParaEmpresa(
    postulacion: { estatus: EstatusPostulacion; editableHasta: Date },
    ahora: Date = new Date(),
): boolean {
    if (postulacion.estatus === EstatusPostulacion.CANCELADA) return false;
    return ahora.getTime() >= new Date(postulacion.editableHasta).getTime();
}

export const MAX_CARACTERES_MENSAJE_POSTULACION = 1000;

export function validarMensajePostulacion(texto: unknown): { ok: true; limpio: string } | { ok: false; mensaje: string } {
    if (typeof texto !== "string") {
        return { ok: false, mensaje: "Mensaje inválido." };
    }
    const limpio = texto.trim();
    if (limpio.length === 0) {
        return { ok: false, mensaje: "El mensaje no puede estar vacío." };
    }
    if (limpio.length > MAX_CARACTERES_MENSAJE_POSTULACION) {
        return {
            ok: false,
            mensaje: `El mensaje supera el límite de ${MAX_CARACTERES_MENSAJE_POSTULACION} caracteres.`,
        };
    }
    return { ok: true, limpio };
}
