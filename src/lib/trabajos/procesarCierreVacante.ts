import { prisma } from "@/lib/prisma";
import { EstatusPostulacion, RolUsuario } from "@prisma/client";

/**
 * Worker durable que procesa la conclusión de convocatorias por lotes acotados (ej. 25).
 * - No colapsa la transacción HTTP original.
 * - Respeta la ventana de gracia de 5 minutos de aspirantes que acaban de postularse.
 * - Aplica rechazo cortés con causa estructurada (CUPO_CUBIERTO).
 * - Encola notificaciones in-app y correos Outbox deduplicados.
 * - Cancela invitaciones de chat pendientes huérfanas.
 */
export async function procesarLoteCierreVacante(limiteLote = 25) {
    const ahora = new Date();

    // 1. Reclamar el trabajo de cierre más antiguo pendiente
    const trabajo = await prisma.trabajoCierre.findFirst({
        where: {
            estado: { in: ["PENDIENTE", "EN_PROCESO"] }
        },
        orderBy: { createdAt: "asc" }
    });

    if (!trabajo) {
        return { procesados: 0, finalizado: false };
    }

    // Marcar como en proceso
    await prisma.trabajoCierre.update({
        where: { id: trabajo.id },
        data: { estado: "EN_PROCESO" }
    });

    const vacante = await prisma.vacante.findUnique({
        where: { id: trabajo.vacanteId },
        include: {
            empresa: {
                select: {
                    id: true,
                    nombre_comercial: true,
                    usuarioId: true
                }
            }
        }
    });

    if (!vacante) {
        await prisma.trabajoCierre.update({
            where: { id: trabajo.id },
            data: { estado: "ERROR", ultimoError: "Vacante no encontrada." }
        });
        return { procesados: 0, finalizado: true };
    }

    // 2. Buscar lote de postulaciones no resueltas
    const postulaciones = await prisma.postulacion.findMany({
        where: {
            vacanteId: trabajo.vacanteId,
            id: { gt: trabajo.cursorPostulacionId },
            estatus: {
                in: [EstatusPostulacion.ENVIADA, EstatusPostulacion.VISTA, EstatusPostulacion.EN_REVISION]
            }
        },
        take: limiteLote,
        orderBy: { id: "asc" },
        include: {
            estudiante: {
                select: {
                    id: true,
                    nombre: true,
                    apellidoPaterno: true,
                    usuarioId: true,
                    usuario: { select: { id: true, correo: true } }
                }
            }
        }
    });

    if (postulaciones.length === 0) {
        // Verificar si quedan postulaciones que estaban en gracia
        const restantesEnGracia = await prisma.postulacion.count({
            where: {
                vacanteId: trabajo.vacanteId,
                estatus: {
                    in: [EstatusPostulacion.ENVIADA, EstatusPostulacion.VISTA, EstatusPostulacion.EN_REVISION]
                },
                editableHasta: { gt: ahora }
            }
        });

        if (restantesEnGracia === 0) {
            // Se concluyó el trabajo completamente
            await prisma.trabajoCierre.update({
                where: { id: trabajo.id },
                data: {
                    estado: "COMPLETADO",
                    updatedAt: ahora
                }
            });
            return { procesados: 0, finalizado: true };
        } else {
            // Aún hay casos en gracia diferidos; reiniciar cursor para la siguiente pasada
            await prisma.trabajoCierre.update({
                where: { id: trabajo.id },
                data: {
                    cursorPostulacionId: 0,
                    updatedAt: ahora
                }
            });
            return { procesados: 0, finalizado: false, diferidasPorGracia: restantesEnGracia };
        }
    }

    let procesadasEnEsteLote = 0;
    let ultimoIdProcesado = trabajo.cursorPostulacionId;

    for (const post of postulaciones) {
        ultimoIdProcesado = post.id;

        // Regla: si aún está en ventana de gracia de 5 min, no resolver todavía
        if (post.editableHasta && new Date(post.editableHasta) > ahora) {
            continue;
        }

        const nuevaVersion = post.version + 1;

        await prisma.$transaction(async (tx) => {
            // Actualizar a RECHAZADA con motivo CUPO_CUBIERTO
            await tx.postulacion.update({
                where: { id: post.id },
                data: {
                    estatus: EstatusPostulacion.RECHAZADA,
                    motivoResolucion: "CUPO_CUBIERTO",
                    resueltaAt: ahora,
                    version: nuevaVersion
                }
            });

            // Auditoría
            await tx.postulacionEvento.create({
                data: {
                    postulacionId: post.id,
                    secuencia: nuevaVersion,
                    tipo: "RECHAZADA",
                    actorRol: RolUsuario.EMPRESA,
                    actorId: vacante.empresa.usuarioId,
                    estatusAnterior: post.estatus,
                    estatusNuevo: EstatusPostulacion.RECHAZADA,
                    mensajePublico: "Convocatoria concluida: Las plazas disponibles fueron cubiertas por otros postulantes seleccionados.",
                }
            });

            // Notificación in-app al estudiante
            await tx.notificacion.create({
                data: {
                    usuarioId: post.estudiante.usuario.id,
                    titulo: "Convocatoria concluida",
                    mensaje: `La vacante "${vacante.titulo}" en ${vacante.empresa.nombre_comercial} ha cubierto el 100% de sus plazas disponibles.`,
                    enlace: "/mis-postulaciones",
                    tipo: "GENERAL"
                }
            });

            // Monotónico para estudiante
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${post.estudiante.usuario.id}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;

            // Encolar correo transaccional en Outbox
            const dedupKey = `rechazo-cupo:${post.id}:${nuevaVersion}`;
            await tx.outboxEvento.create({
                data: {
                    tipo: "CAMBIO_ESTATUS",
                    postulacionId: post.id,
                    destinatarioEmail: post.estudiante.usuario.correo,
                    destinatarioNombre: `${post.estudiante.nombre} ${post.estudiante.apellidoPaterno}`,
                    asunto: `Actualización: ${vacante.titulo} - Plazas cubiertas`,
                    titulo: "Convocatoria finalizada",
                    mensaje: `Agradecemos enormemente tu interés y el tiempo dedicado a postularte para "${vacante.titulo}".\n\nTe informamos que las plazas para esta posición han sido asignadas en su totalidad. Te invitamos a continuar explorando las demás oportunidades activas en la Bolsa de Trabajo Joby.`,
                    enlace: "/mis-postulaciones",
                    enlaceTexto: "Ver Mis Postulaciones",
                    tipoColor: "WARNING",
                    claveDeduplicacion: dedupKey,
                    notBefore: ahora,
                    estado: "PENDIENTE"
                }
            });

            // Cancelar solicitudes de contacto pendientes huérfanas
            await tx.solicitudContacto.updateMany({
                where: {
                    postulacionId: post.id,
                    estatus: "PENDIENTE"
                },
                data: {
                    estatus: "EXPIRADA",
                    respondidaAt: ahora
                }
            });
        });

        procesadasEnEsteLote++;
    }

    // Actualizar progreso del trabajo
    await prisma.trabajoCierre.update({
        where: { id: trabajo.id },
        data: {
            cursorPostulacionId: ultimoIdProcesado,
            procesadas: { increment: procesadasEnEsteLote },
            updatedAt: ahora
        }
    });

    return {
        procesados: procesadasEnEsteLote,
        finalizado: false,
        cursor: ultimoIdProcesado
    };
}

