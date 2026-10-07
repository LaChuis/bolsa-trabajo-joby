import { EstatusPostulacion } from "@prisma/client";

/**
 * Transiciones de candidatura permitidas, compartidas por la acción del
 * servidor y la interfaz de decisión. Los estados finales no admiten salidas.
 */
export const TRANSICIONES_POSTULACION: Record<EstatusPostulacion, EstatusPostulacion[]> = {
    [EstatusPostulacion.ENVIADA]: [
        EstatusPostulacion.VISTA,
        EstatusPostulacion.EN_REVISION,
        EstatusPostulacion.ACEPTADA,
        EstatusPostulacion.RECHAZADA,
    ],
    [EstatusPostulacion.VISTA]: [
        EstatusPostulacion.EN_REVISION,
        EstatusPostulacion.ACEPTADA,
        EstatusPostulacion.RECHAZADA,
    ],
    [EstatusPostulacion.EN_REVISION]: [
        EstatusPostulacion.ACEPTADA,
        EstatusPostulacion.RECHAZADA,
    ],
    [EstatusPostulacion.ACEPTADA]: [],
    [EstatusPostulacion.RECHAZADA]: [],
    [EstatusPostulacion.CANCELADA]: [],
};

export function transicionesPostulacionPermitidas(
    estatus: EstatusPostulacion,
): EstatusPostulacion[] {
    return TRANSICIONES_POSTULACION[estatus] ?? [];
}
