import { EstatusPostulacion, Prisma, RolUsuario } from "@prisma/client";
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion";

/**
 * Responder a los candidatos pendientes cuando una vacante termina. Lo comparten:
 * - «Cerrar vacante» (RN-VAC-06, DEC-033, DEC-067): responde a todos en la misma transacción, también a
 *   los que siguen en sus 5 minutos de gracia;
 * - el trabajo de cierre por lotes (`procesarLoteCierreVacante`): cupo cubierto y empresa desactivada, que
 *   esperan a que termine la gracia (RN-CTA-11).
 */

/** Causa de conclusión de una vacante que la empresa cerró con «Cerrar vacante» (DEC-033). */
export const CAUSA_CIERRE_EMPRESA = "CANCELADA_EMPRESA";
/** Causa de conclusión de las vacantes de una empresa que la escuela desactivó (RN-CTA-11, KAN-45). */
export const CAUSA_EMPRESA_DESACTIVADA = "EMPRESA_DESACTIVADA";

/**
 * RN-CTA-11: mensaje neutro para los candidatos de una empresa desactivada; no dice por qué (PM,
 * 2026-11-04). Texto provisional, fila 20 de "Detalles por definir".
 */
export const MENSAJE_VACANTE_CERRADA =
    "Esta vacante se cerró y tu postulación ya no continuará. Gracias por tu interés; sigue explorando otras vacantes en Joby.";

/** Las postulaciones que todavía esperan respuesta. */
export const ESTATUS_PENDIENTES_DE_RESPUESTA = [EstatusPostulacion.ENVIADA, EstatusPostulacion.VISTA, EstatusPostulacion.EN_REVISION];

export type ResolucionCierre = {
    motivo: string;
    prefijoOutbox: string;
    mensajePublico: string;
    titulo: string;
    notificacion: string;
    asunto: string;
    correo: string;
};

type VacanteQueSeCierra = { id: number; titulo: string; causaConclusion: string | null; empresa: { usuarioId: number; nombre_comercial: string } };

/** Los textos y el motivo que recibe cada candidato, según por qué terminó la vacante. */
export function resolucionDeCierre(vacante: VacanteQueSeCierra): ResolucionCierre {
    if (vacante.causaConclusion === CAUSA_EMPRESA_DESACTIVADA) {
        return {
            motivo: CAUSA_EMPRESA_DESACTIVADA,
            prefijoOutbox: "rechazo-empresa-desactivada",
            mensajePublico: MENSAJE_VACANTE_CERRADA,
            titulo: "La vacante se cerró",
            notificacion: `La vacante "${vacante.titulo}" se cerró y tu postulación ya no continuará. Gracias por tu interés; sigue explorando otras vacantes en Joby.`,
            asunto: `Actualización: ${vacante.titulo}`,
            correo: `La vacante "${vacante.titulo}" se cerró y tu postulación ya no continuará.\n\nGracias por tu interés; sigue explorando otras vacantes en la Bolsa de Trabajo Joby.`,
        };
    }
    if (vacante.causaConclusion === CAUSA_CIERRE_EMPRESA) {
        return {
            motivo: CAUSA_CIERRE_EMPRESA,
            prefijoOutbox: "rechazo-cierre-empresa",
            mensajePublico: "Convocatoria concluida: La empresa dio por concluido el proceso de selección. Tu candidatura no fue seleccionada.",
            titulo: "Proceso de selección concluido por la empresa",
            notificacion: `La empresa ${vacante.empresa.nombre_comercial} dio por concluido el proceso de selección de la vacante "${vacante.titulo}". Tu candidatura no fue seleccionada.`,
            asunto: `Actualización: ${vacante.titulo} - Selección concluida por la empresa`,
            correo: `Agradecemos tu interés y el tiempo dedicado a postularte para "${vacante.titulo}".\n\nLa empresa ${vacante.empresa.nombre_comercial} dio por concluido el proceso de selección. Tu candidatura no fue seleccionada. Te invitamos a explorar las demás oportunidades activas en la Bolsa de Trabajo Joby.`,
        };
    }
    return {
        motivo: "CUPO_CUBIERTO",
        prefijoOutbox: "rechazo-cupo",
        mensajePublico: "Convocatoria concluida: Las plazas disponibles fueron cubiertas por otros postulantes seleccionados.",
        titulo: "Convocatoria finalizada",
        notificacion: `La vacante "${vacante.titulo}" en ${vacante.empresa.nombre_comercial} ha cubierto el 100% de sus plazas disponibles.`,
        asunto: `Actualización: ${vacante.titulo} - Plazas cubiertas`,
        correo: `Agradecemos enormemente tu interés y el tiempo dedicado a postularte para "${vacante.titulo}".\n\nTe informamos que las plazas para esta posición han sido asignadas en su totalidad. Te invitamos a continuar explorando las demás oportunidades activas en la Bolsa de Trabajo Joby.`,
    };
}

/** Lo que hace falta del estudiante para avisarle. */
export const INCLUDE_ESTUDIANTE_PARA_CIERRE = {
    estudiante: {
        select: {
            id: true,
            nombre: true,
            apellidoPaterno: true,
            usuarioId: true,
            usuario: { select: { id: true, correo: true } },
        },
    },
} as const;

type CandidaturaQueSeCierra = Prisma.PostulacionGetPayload<{ include: typeof INCLUDE_ESTUDIANTE_PARA_CIERRE }>;

/**
 * Pasa una candidatura bloqueada a RECHAZADA («No seleccionada») y deja su evento con el mensaje, el aviso
 * en la campana y el correo en la cola; vence sus solicitudes de contacto pendientes. Con
 * `respetarGracia`, el cambio solo procede si su gracia ya terminó (el trabajo de cierre).
 */
export async function resolverCandidaturaPorCierre(tx: Prisma.TransactionClient, { vacante, post, resolucion, ahora, respetarGracia }: {
    vacante: Pick<VacanteQueSeCierra, "id" | "empresa">;
    post: CandidaturaQueSeCierra;
    resolucion: ResolucionCierre;
    ahora: Date;
    respetarGracia: boolean;
}): Promise<void> {
    const cambio = await tx.postulacion.updateMany({
        where: {
            id: post.id, vacanteId: vacante.id, version: post.version, estatus: post.estatus,
            ...(respetarGracia ? { editableHasta: { lte: ahora } } : {}),
        },
        data: {
            estatus: EstatusPostulacion.RECHAZADA,
            motivoResolucion: resolucion.motivo,
            resueltaAt: ahora,
            version: { increment: 1 },
        },
    });
    if (cambio.count !== 1) throw new ErrorProcesoSeleccion("La candidatura cambió durante el cierre.");
    const actualizada = await tx.postulacion.findUniqueOrThrow({ where: { id: post.id }, select: { version: true } });
    const nuevaVersion = actualizada.version;

    // Una empresa desactivada no decide: el cierre lo hace la escuela
    const loCierraLaEscuela = resolucion.motivo === CAUSA_EMPRESA_DESACTIVADA;
    await tx.postulacionEvento.create({
        data: {
            postulacionId: post.id,
            secuencia: nuevaVersion,
            tipo: "RECHAZADA",
            actorRol: loCierraLaEscuela ? RolUsuario.ADMIN : RolUsuario.EMPRESA,
            actorId: loCierraLaEscuela ? null : vacante.empresa.usuarioId,
            estatusAnterior: post.estatus,
            estatusNuevo: EstatusPostulacion.RECHAZADA,
            mensajePublico: resolucion.mensajePublico,
            createdAt: ahora,
        },
    });

    // RN-CTA-19: si la cuenta del estudiante ya se borró, no hay a quién avisar
    const estudiante = post.estudiante;
    if (estudiante) {
        await tx.notificacion.create({
            data: {
                usuarioId: estudiante.usuario.id,
                titulo: resolucion.motivo === "CUPO_CUBIERTO" ? "Convocatoria concluida" : resolucion.titulo,
                mensaje: resolucion.notificacion,
                enlace: "/mis-postulaciones",
                tipo: "GENERAL",
            },
        });
        // La campana del estudiante vuelve a leer su bandeja
        await tx.$executeRaw`
            INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
            VALUES (${estudiante.usuario.id}, 1, NOW())
            ON CONFLICT ("usuarioId")
            DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
        `;
        await tx.outboxEvento.create({
            data: {
                tipo: "CAMBIO_ESTATUS",
                postulacionId: post.id,
                destinatarioEmail: estudiante.usuario.correo,
                destinatarioNombre: `${estudiante.nombre} ${estudiante.apellidoPaterno}`,
                asunto: resolucion.asunto,
                titulo: resolucion.titulo,
                mensaje: resolucion.correo,
                enlace: "/mis-postulaciones",
                enlaceTexto: "Ver Mis Postulaciones",
                tipoColor: "WARNING",
                claveDeduplicacion: `${resolucion.prefijoOutbox}:${post.id}:${nuevaVersion}`,
                notBefore: ahora,
                estado: "PENDIENTE",
            },
        });
    }

    await tx.solicitudContacto.updateMany({
        where: { postulacionId: post.id, estatus: "PENDIENTE" },
        data: { estatus: "EXPIRADA", respondidaAt: ahora },
    });
}

/**
 * RN-VAC-06 (DEC-033, DEC-067): responde a todas las candidaturas pendientes de una vacante que se acaba de
 * cerrar, también a las que siguen en su gracia. Debe correr en la misma transacción que marca la vacante,
 * con la empresa y la vacante ya bloqueadas. Devuelve cuántas respondió.
 */
export async function responderPendientesAlCerrar(tx: Prisma.TransactionClient, vacante: VacanteQueSeCierra, ahora: Date): Promise<number> {
    const pendientes = await tx.postulacion.findMany({
        where: { vacanteId: vacante.id, estatus: { in: ESTATUS_PENDIENTES_DE_RESPUESTA } },
        select: { id: true },
        orderBy: { id: "asc" },
    });
    if (pendientes.length === 0) return 0;
    const ids = pendientes.map((post) => post.id);
    await tx.$queryRaw`SELECT id FROM "Postulacion" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
    // Después del bloqueo: lo que el estudiante canceló o la empresa decidió mientras tanto ya no se toca
    const candidaturas = await tx.postulacion.findMany({
        where: { id: { in: ids }, vacanteId: vacante.id, estatus: { in: ESTATUS_PENDIENTES_DE_RESPUESTA } },
        orderBy: { id: "asc" },
        include: INCLUDE_ESTUDIANTE_PARA_CIERRE,
    });
    const resolucion = resolucionDeCierre(vacante);
    for (const post of candidaturas) {
        await resolverCandidaturaPorCierre(tx, { vacante, post, resolucion, ahora, respetarGracia: false });
    }
    return candidaturas.length;
}
