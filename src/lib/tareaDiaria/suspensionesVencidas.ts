import { prisma } from "@/lib/prisma";
import { fechaEnChetumal, inicioDelDiaEnChetumal, plazoCumplido, sumarDias, type FechaCalendario } from "@/lib/fechasChetumal";
import { DIAS_CIERRE_SUSPENSION } from "@/lib/empresas/permisosEmpresa";
import {
    ESTATUS_PENDIENTES_DE_RESPUESTA, INCLUDE_ESTUDIANTE_PARA_CIERRE, resolucionEmpresaSuspendida, resolverCandidaturaPorCierre,
} from "@/lib/postulaciones/cierreVacante";
import { bloquearPostulacion, ejecutarTransaccionSeleccion } from "@/lib/postulaciones/transaccion";
import { recorrerPorLotes, type ContextoTrabajo, type ResultadoElemento } from "./lotes";

/**
 * Instante antes del cual empezó una suspensión que ya cumplió sus 30 días hoy: suspendida el día D (en Chetumal),
 * se cierra en la corrida del día D + 30 o después (DEC-061).
 */
export function corteSuspension(hoy: FechaCalendario): Date {
    return inicioDelDiaEnChetumal(sumarDias(hoy, 1 - DIAS_CIERRE_SUSPENSION));
}

/** La suspensión que empezó en `suspendidaAt` ya cumplió sus 30 días de Chetumal. */
export function suspensionVencida(suspendidaAt: Date, hoy: FechaCalendario): boolean {
    return plazoCumplido(fechaEnChetumal(suspendidaAt), DIAS_CIERRE_SUSPENSION, hoy);
}

/**
 * Cierra una postulación si su empresa sigue suspendida y ya pasaron los 30 días. Bloquea Empresa → Vacante →
 * Postulación y vuelve a revisar todo: si la escuela levantó la suspensión, o la postulación ya tuvo respuesta, no hace
 * nada. Una vacante concluida (cerrada, retirada o de una empresa desactivada) tiene su propio cierre.
 */
async function cerrarPostulacionDeSuspendida(postulacionId: number, hoy: FechaCalendario): Promise<ResultadoElemento> {
    const cerrada = await ejecutarTransaccionSeleccion(async (tx) => {
        const vacante = await bloquearPostulacion(tx, postulacionId);
        const empresa = vacante?.empresa;
        if (!vacante || !empresa || empresa.estatus_verificacion !== "SUSPENDIDA" || !empresa.suspendidaAt ||
            !suspensionVencida(empresa.suspendidaAt, hoy) || vacante.procesoConcluidoAt !== null) return false;
        const post = await tx.postulacion.findUnique({ where: { id: postulacionId }, include: INCLUDE_ESTUDIANTE_PARA_CIERRE });
        const ahora = new Date();
        if (!post || post.vacanteId !== vacante.id || !ESTATUS_PENDIENTES_DE_RESPUESTA.some((estatus) => estatus === post.estatus) ||
            post.editableHasta > ahora) return false;
        await resolverCandidaturaPorCierre(tx, {
            vacante, post, resolucion: resolucionEmpresaSuspendida(vacante), ahora, respetarGracia: true,
        });
        return true;
    });
    return cerrada ? "procesado" : "omitido";
}

/**
 * RN-EMP-09, RN-ADM-04 (DEC-026): a los 30 días de Chetumal de la suspensión, las postulaciones en proceso de todas
 * las vacantes de la empresa (abiertas, pausadas o vencidas) pasan a «No seleccionada» con el mensaje neutro, aviso en
 * la campana y correo. Si la escuela levanta la suspensión antes, no se toca nada; cada suspensión cuenta su plazo.
 */
export async function cerrarPostulacionesDeSuspendidas({ hoy, presupuesto }: ContextoTrabajo) {
    const corte = corteSuspension(hoy);
    return recorrerPorLotes({
        trabajo: "suspensionesVencidas",
        presupuesto,
        buscarLote: (despuesDeId, tamano) => prisma.postulacion.findMany({
            where: {
                id: { gt: despuesDeId },
                estatus: { in: ESTATUS_PENDIENTES_DE_RESPUESTA },
                vacante: {
                    procesoConcluidoAt: null,
                    empresa: { estatus_verificacion: "SUSPENDIDA", suspendidaAt: { lt: corte } },
                },
            },
            select: { id: true },
            orderBy: { id: "asc" },
            take: tamano,
        }),
        procesar: ({ id }) => cerrarPostulacionDeSuspendida(id, hoy),
    });
}
