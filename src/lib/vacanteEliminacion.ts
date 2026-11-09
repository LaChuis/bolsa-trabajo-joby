import type { Prisma } from "@prisma/client";
import { encodeId } from "@/lib/hash";
import { urlDeLaApp } from "@/lib/urlApp";
import { urlCortaVacante, urlPerfilPublicoVacante } from "@/lib/vacanteUrls";

/**
 * RN-VAC-08 (DEC-035): una vacante se elimina solo si no tiene historial. La acción de eliminar y la página
 * de vacantes usan esta misma revisión, así el botón «Eliminar Vacante» solo aparece cuando de verdad se puede.
 */

export type EstadoVacanteParaEliminar = {
    id: number;
    empresaId: number;
    estatus: string;
    procesoConcluidoAt: Date | null;
    causaConclusion: string | null;
    cerrada_en: Date | null;
};

type ClienteConsultas = Pick<Prisma.TransactionClient, "vacante" | "outboxEvento" | "notificacion">;

export const MOTIVO_HISTORIAL_DE_CIERRE = "No puedes eliminar una vacante con historial de cierre o conclusión.";
export const MOTIVO_HISTORIAL_RELACIONADO = "No puedes eliminar una vacante con postulaciones o historial relacionado.";
export const MOTIVO_NOTIFICACIONES = "No puedes eliminar una vacante con notificaciones relacionadas.";

/** Una vacante que se cerró o se concluyó alguna vez conserva ese historial. */
export function estadoPermiteEliminar(vacante: EstadoVacanteParaEliminar): boolean {
    return vacante.estatus !== "CERRADA" && vacante.procesoConcluidoAt === null &&
        vacante.causaConclusion === null && vacante.cerrada_en === null;
}

/** Enlaces exactos que guardan los avisos de una vacante (sin FK): relativos y con el origen de la app. */
function enlacesDeVacante(vacante: { id: number; empresaId: number }): string[] {
    const rutas = [`/empresa/candidatos/${encodeId(vacante.id)}`, `/vacantes/${vacante.id}`,
        urlCortaVacante(vacante.empresaId, vacante.id), urlPerfilPublicoVacante(vacante.empresaId, vacante.id)];
    const origen = urlDeLaApp();
    return [...rutas, ...rutas.map((ruta) => `${origen}${ruta}`)];
}

/**
 * Qué vacantes tienen historial y por qué, en tres consultas para cualquier número de vacantes:
 * las relaciones (postulaciones, aun canceladas, plazas, trabajos de cierre, publicaciones, solicitudes y
 * conversaciones) y, para las que no tienen, los correos y notificaciones que apuntan a ellas.
 */
export async function historialQueImpideEliminar(
    db: ClienteConsultas,
    vacantes: { id: number; empresaId: number }[],
): Promise<Map<number, string>> {
    const motivos = new Map<number, string>();
    if (vacantes.length === 0) return motivos;

    const conteos = await db.vacante.findMany({
        where: { id: { in: vacantes.map(({ id }) => id) } },
        select: { id: true, _count: { select: {
            postulaciones: true, asignacionesPlaza: true, trabajosCierre: true,
            publicaciones: true, solicitudesContacto: true, conversaciones: true,
        } } },
    });
    for (const { id, _count } of conteos) {
        if (Object.values(_count).some((cantidad) => cantidad > 0)) motivos.set(id, MOTIVO_HISTORIAL_RELACIONADO);
    }

    const sinRelaciones = vacantes.filter(({ id }) => !motivos.has(id));
    if (sinRelaciones.length === 0) return motivos;

    const vacantePorEnlace = new Map<string, number>();
    for (const vacante of sinRelaciones) {
        for (const enlace of enlacesDeVacante(vacante)) vacantePorEnlace.set(enlace, vacante.id);
    }
    const enlaces = [...vacantePorEnlace.keys()];
    const [correos, notificaciones] = await Promise.all([
        db.outboxEvento.findMany({ where: { enlace: { in: enlaces } }, select: { enlace: true }, distinct: ["enlace"] }),
        db.notificacion.findMany({
            where: { OR: [
                ...sinRelaciones.map(({ id }) => ({ datos: { path: ["vacanteId"], equals: id } })),
                { enlace: { in: enlaces } },
            ] },
            select: { enlace: true, datos: true },
        }),
    ]);
    const ids = new Set(sinRelaciones.map(({ id }) => id));
    for (const aviso of [...correos, ...notificaciones]) {
        const porEnlace = aviso.enlace ? vacantePorEnlace.get(aviso.enlace) : undefined;
        if (porEnlace !== undefined) motivos.set(porEnlace, MOTIVO_NOTIFICACIONES);
        const datos = "datos" in aviso ? aviso.datos : null;
        const porDatos = datos && typeof datos === "object" && !Array.isArray(datos) ? (datos as Prisma.JsonObject).vacanteId : undefined;
        if (typeof porDatos === "number" && ids.has(porDatos)) motivos.set(porDatos, MOTIVO_NOTIFICACIONES);
    }
    return motivos;
}

/** Ids de las vacantes que se pueden eliminar: sin historial de cierre y sin nada relacionado. */
export async function vacantesEliminables(
    db: ClienteConsultas,
    vacantes: EstadoVacanteParaEliminar[],
): Promise<Set<number>> {
    const candidatas = vacantes.filter(estadoPermiteEliminar);
    const motivos = await historialQueImpideEliminar(db, candidatas);
    return new Set(candidatas.filter(({ id }) => !motivos.has(id)).map(({ id }) => id));
}
