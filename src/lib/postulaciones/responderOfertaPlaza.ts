import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { RolUsuario, EstatusVacante } from "@prisma/client";
import { revalidatePath } from "next/cache";

export interface ResponderOfertaInput {
    asignacionId: number;
    versionEsperada?: number;
    motivoDeclinacion?: string;
}

export interface ResponderOfertaResultado {
    success: boolean;
    error?: string;
    message?: string;
}

/**
 * El estudiante confirma formalmente una oferta de plaza reservada.
 */
export async function confirmarOfertaPlazaService(
    input: ResponderOfertaInput
): Promise<ResponderOfertaResultado> {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
        });

        if (!usuario?.estudiante) {
            return { success: false, error: "No autorizado: Se requiere cuenta de estudiante activa." };
        }

        const ahora = new Date();

        return await prisma.$transaction(async (tx) => {
            const asignacion = await tx.asignacionPlaza.findUnique({
                where: { id: input.asignacionId },
                include: {
                    postulacion: {
                        include: {
                            estudiante: {
                                include: {
                                    usuario: { select: { id: true, correo: true } }
                                }
                            },
                            vacante: {
                                include: {
                                    empresa: {
                                        include: {
                                            usuario: { select: { id: true, correo: true } }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            if (!asignacion) {
                return { success: false, error: "Asignación de plaza no encontrada." };
            }

            if (asignacion.postulacion.estudianteId !== usuario.estudiante.id) {
                return { success: false, error: "Acceso denegado: Esta asignación pertenece a otro estudiante." };
            }

            if (input.versionEsperada !== undefined && asignacion.version !== input.versionEsperada) {
                return { success: false, error: "La asignación ha cambiado. Por favor recarga la página." };
            }

            if (asignacion.estatus === "CONFIRMADA") {
                return { success: false, error: "Esta plaza ya ha sido confirmada previamente." };
            }

            if (asignacion.estatus !== "RESERVADA") {
                return { success: false, error: `No es posible confirmar una oferta en estado '${asignacion.estatus}'.` };
            }

            if (asignacion.expiraAt < ahora) {
                // Marcar como vencida si ya pasó el plazo
                await tx.asignacionPlaza.update({
                    where: { id: asignacion.id },
                    data: { estatus: "VENCIDA", updatedAt: ahora }
                });
                return { success: false, error: "El plazo límite para confirmar esta oferta ha expirado." };
            }

            // Bloquear la vacante para conteo de confirmaciones
            const [vacanteBloqueada] = await tx.$queryRaw<Array<{ id: number; numPosiciones: number; procesoConcluidoAt: Date | null }>>`
                SELECT id, "numPosiciones", "procesoConcluidoAt"
                FROM "Vacante"
                WHERE id = ${asignacion.vacanteId}
                FOR UPDATE
            `;

            // Pasar la asignación a CONFIRMADA
            const asignacionActualizada = await tx.asignacionPlaza.update({
                where: { id: asignacion.id },
                data: {
                    estatus: "CONFIRMADA",
                    respondidaAt: ahora,
                    version: { increment: 1 }
                }
            });

            // Registrar auditoría en PostulacionEvento
            await tx.postulacionEvento.create({
                data: {
                    postulacionId: asignacion.postulacionId,
                    secuencia: asignacion.postulacion.version + 1,
                    tipo: "ACEPTADA",
                    actorRol: RolUsuario.ESTUDIANTE,
                    actorId: usuario.id,
                    estatusAnterior: asignacion.postulacion.estatus,
                    estatusNuevo: asignacion.postulacion.estatus,
                    mensajePublico: "El estudiante ha confirmado la oferta de plaza.",
                }
            });

            // Actualizar la versión de la postulación
            await tx.postulacion.update({
                where: { id: asignacion.postulacionId },
                data: { version: { increment: 1 } }
            });

            const empresaUsuarioId = asignacion.postulacion.vacante.empresa.usuario.id;
            const empresaNombre = asignacion.postulacion.vacante.empresa.nombre_comercial;
            const vacanteTitulo = asignacion.postulacion.vacante.titulo;
            const estudianteNombreCompleto = `${asignacion.postulacion.estudiante.nombre} ${asignacion.postulacion.estudiante.apellidoPaterno}`;

            // Notificación in-app a la empresa
            await tx.notificacion.create({
                data: {
                    usuarioId: empresaUsuarioId,
                    titulo: "🎉 ¡Plaza confirmada por el candidato!",
                    mensaje: `El candidato ${estudianteNombreCompleto} ha confirmado su plaza para la vacante "${vacanteTitulo}".`,
                    enlace: `/empresa/vacantes`,
                    tipo: "GENERAL"
                }
            });

            // Monotónico para empresa
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${empresaUsuarioId}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;

            // Outbox a la empresa
            const dedupKey = `plaza-confirmada:${asignacion.id}:${asignacionActualizada.version}`;
            await tx.outboxEvento.create({
                data: {
                    tipo: "CAMBIO_ESTATUS",
                    postulacionId: asignacion.postulacionId,
                    destinatarioEmail: asignacion.postulacion.vacante.empresa.usuario.correo,
                    destinatarioNombre: empresaNombre,
                    asunto: `¡Plaza Confirmada! - ${vacanteTitulo}`,
                    titulo: "Candidato confirmó la oferta de plaza",
                    mensaje: `El candidato ${estudianteNombreCompleto} ha confirmado su aceptación para la vacante "${vacanteTitulo}". Puedes coordinar los detalles formales mediante el canal de mensajes habilitado en la plataforma.`,
                    enlace: "/empresa/mensajes",
                    enlaceTexto: "Ir al Panel de Empresa",
                    tipoColor: "SUCCESS",
                    claveDeduplicacion: dedupKey,
                    notBefore: ahora,
                    estado: "PENDIENTE"
                }
            });

            // Verificar si con esta confirmación se completaron todas las plazas requeridas
            const totalConfirmadas = await tx.asignacionPlaza.count({
                where: {
                    vacanteId: asignacion.vacanteId,
                    estatus: "CONFIRMADA"
                }
            });

            const capacidad = vacanteBloqueada?.numPosiciones || 1;
            const seCompletaronTodas = totalConfirmadas >= capacidad;

            if (seCompletaronTodas && !vacanteBloqueada.procesoConcluidoAt) {
                // Marcar vacante como concluida por cupo cubierto y cerrada
                await tx.vacante.update({
                    where: { id: asignacion.vacanteId },
                    data: {
                        estatus: EstatusVacante.CERRADA,
                        procesoConcluidoAt: ahora,
                        causaConclusion: "CUPO_CUBIERTO",
                        cerrada_en: ahora
                    }
                });

                // Registrar TrabajoCierre para procesar en lotes a los demás candidatos
                await tx.trabajoCierre.create({
                    data: {
                        vacanteId: asignacion.vacanteId,
                        estado: "PENDIENTE",
                        version: 1
                    }
                });
            }

            return {
                success: true,
                message: "¡Has confirmado tu plaza con éxito! La empresa ha sido notificada para coordinar la incorporación."
            };
        });

    } catch (error: any) {
        console.error("Error en confirmarOfertaPlazaService:", error);
        return { success: false, error: error?.message || "Error al confirmar la oferta de plaza." };
    }
}

/**
 * El estudiante declina formalmente una oferta de plaza reservada.
 * La plaza queda liberada inmediatamente para la empresa.
 */
export async function declinarOfertaPlazaService(
    input: ResponderOfertaInput
): Promise<ResponderOfertaResultado> {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
        });

        if (!usuario?.estudiante) {
            return { success: false, error: "No autorizado." };
        }

        const ahora = new Date();

        return await prisma.$transaction(async (tx) => {
            const asignacion = await tx.asignacionPlaza.findUnique({
                where: { id: input.asignacionId },
                include: {
                    postulacion: {
                        include: {
                            estudiante: {
                                include: {
                                    usuario: { select: { id: true, correo: true } }
                                }
                            },
                            vacante: {
                                include: {
                                    empresa: {
                                        include: {
                                            usuario: { select: { id: true, correo: true } }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            if (!asignacion) {
                return { success: false, error: "Asignación de plaza no encontrada." };
            }

            if (asignacion.postulacion.estudianteId !== usuario.estudiante.id) {
                return { success: false, error: "Acceso denegado." };
            }

            if (asignacion.estatus === "DECLINADA") {
                return { success: false, error: "Esta oferta ya fue declinada previamente." };
            }

            if (asignacion.estatus === "CONFIRMADA") {
                return { success: false, error: "No es posible declinar una plaza ya confirmada." };
            }

            // Actualizar la asignación a DECLINADA (libera la plaza de inmediato)
            const asignacionActualizada = await tx.asignacionPlaza.update({
                where: { id: asignacion.id },
                data: {
                    estatus: "DECLINADA",
                    respondidaAt: ahora,
                    version: { increment: 1 }
                }
            });

            // Registrar auditoría en PostulacionEvento
            await tx.postulacionEvento.create({
                data: {
                    postulacionId: asignacion.postulacionId,
                    secuencia: asignacion.postulacion.version + 1,
                    tipo: "RECHAZADA",
                    actorRol: RolUsuario.ESTUDIANTE,
                    actorId: usuario.id,
                    estatusAnterior: asignacion.postulacion.estatus,
                    estatusNuevo: asignacion.postulacion.estatus,
                    mensajePublico: input.motivoDeclinacion
                        ? `El estudiante declinó la oferta. Motivo: ${input.motivoDeclinacion}`
                        : "El estudiante declinó amablemente la oferta de plaza.",
                }
            });

            const empresaUsuarioId = asignacion.postulacion.vacante.empresa.usuario.id;
            const empresaNombre = asignacion.postulacion.vacante.empresa.nombre_comercial;
            const vacanteTitulo = asignacion.postulacion.vacante.titulo;
            const estudianteNombreCompleto = `${asignacion.postulacion.estudiante.nombre} ${asignacion.postulacion.estudiante.apellidoPaterno}`;

            // Notificación in-app a la empresa de plaza liberada
            await tx.notificacion.create({
                data: {
                    usuarioId: empresaUsuarioId,
                    titulo: "Oferta declinada - Plaza liberada",
                    mensaje: `El candidato ${estudianteNombreCompleto} ha declinado la oferta para "${vacanteTitulo}". La plaza se encuentra disponible nuevamente en tu panel.`,
                    enlace: `/empresa/vacantes`,
                    tipo: "GENERAL"
                }
            });

            // Monotónico para empresa
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${empresaUsuarioId}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;

            // Outbox a la empresa
            const dedupKey = `plaza-declinada:${asignacion.id}:${asignacionActualizada.version}`;
            await tx.outboxEvento.create({
                data: {
                    tipo: "CAMBIO_ESTATUS",
                    postulacionId: asignacion.postulacionId,
                    destinatarioEmail: asignacion.postulacion.vacante.empresa.usuario.correo,
                    destinatarioNombre: empresaNombre,
                    asunto: `Actualización: Oferta declinada - ${vacanteTitulo}`,
                    titulo: "Un candidato declinó la oferta de plaza",
                    mensaje: `El candidato ${estudianteNombreCompleto} declinó la oferta para la vacante "${vacanteTitulo}".\n\nTu plaza ha quedado liberada automáticamente para que puedas seleccionar a otro de los aspirantes en lista.`,
                    enlace: "/empresa/vacantes",
                    enlaceTexto: "Revisar Candidatos",
                    tipoColor: "INFO",
                    claveDeduplicacion: dedupKey,
                    notBefore: ahora,
                    estado: "PENDIENTE"
                }
            });

            return {
                success: true,
                message: "Has declinado la oferta. La plaza ha sido liberada para que la empresa pueda asignar a otro aspirante."
            };
        });

    } catch (error: any) {
        console.error("Error en declinarOfertaPlazaService:", error);
        return { success: false, error: error?.message || "Error al declinar la oferta." };
    }
}

