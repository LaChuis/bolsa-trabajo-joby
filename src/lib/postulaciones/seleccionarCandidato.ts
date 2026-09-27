import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { EstatusPostulacion, RolUsuario } from "@prisma/client";
import { encodeId } from "@/lib/utils/hash";
import { revalidatePath } from "next/cache";

export interface SeleccionarCandidatoInput {
    postulacionId: number;
    mensajePublico?: string;
    notaInterna?: string;
    versionEsperada?: number;
    diasVigenciaReserva?: number;
}

export interface SeleccionarCandidatoResultado {
    success: boolean;
    error?: string;
    message?: string;
    plazasOcupadas?: number;
    capacidadTotal?: number;
}

/**
 * Servicio transaccional de selección empresarial con bloqueo pesimista en base de datos.
 * Aplica el protocolo estricto:
 * 1. SELECT ... FOR UPDATE sobre la vacante para evitar sobreasignación concurrente.
 * 2. Conteo de ocupación vigente (CONFIRMADA + RESERVADA vigente).
 * 3. Asignación de plaza en estado RESERVADA con plazo límite.
 * 4. Transición de postulación a ACEPTADA con auditoría y Outbox.
 * 5. Invitación formal de chat con consentimiento (SolicitudContacto) sin forzar apertura unilateral.
 * 6. Actualización atómica de revisión en BandejaEstado.
 */
export async function seleccionarCandidatoService(
    input: SeleccionarCandidatoInput
): Promise<SeleccionarCandidatoResultado> {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.EMPRESA],
        });

        if (!usuario?.empresa) {
            return { success: false, error: "No autorizado: Solo empresas aprobadas pueden seleccionar candidatos." };
        }

        const ahora = new Date();

        return await prisma.$transaction(async (tx) => {
            // 1. Obtener la postulación con select mínimo
            const postulacion = await tx.postulacion.findUnique({
                where: { id: input.postulacionId },
                select: {
                    id: true,
                    estatus: true,
                    version: true,
                    editableHasta: true,
                    primeraVistaAt: true,
                    vacanteId: true,
                    estudianteId: true,
                    estudiante: {
                        select: {
                            id: true,
                            nombre: true,
                            apellidoPaterno: true,
                            usuarioId: true,
                            usuario: { select: { id: true, correo: true } },
                            perfilComunidad: { select: { id: true } }
                        }
                    },
                    vacante: {
                        select: {
                            id: true,
                            empresaId: true,
                            titulo: true,
                            numPosiciones: true,
                            procesoConcluidoAt: true,
                            empresa: {
                                select: {
                                    id: true,
                                    nombre_comercial: true,
                                    perfilComunidad: { select: { id: true } }
                                }
                            }
                        }
                    }
                }
            });

            if (!postulacion) {
                return { success: false, error: "Postulación no encontrada." };
            }

            if (postulacion.vacante.empresaId !== usuario.empresa.id) {
                return { success: false, error: "Acceso denegado: Esta postulación pertenece a otra empresa." };
            }

            // Validar que la postulación no esté en ventana de gracia de 5 minutos
            if (postulacion.editableHasta && new Date(postulacion.editableHasta) > ahora) {
                return { success: false, error: "La postulación aún se encuentra en su período de gracia de 5 minutos." };
            }

            // Validar transiciones permitidas (debe estar en ENVIADA, VISTA o EN_REVISION)
            const permitidasParaAceptar: EstatusPostulacion[] = [
                EstatusPostulacion.ENVIADA,
                EstatusPostulacion.VISTA,
                EstatusPostulacion.EN_REVISION
            ];

            if (!permitidasParaAceptar.includes(postulacion.estatus)) {
                return {
                    success: false,
                    error: `No es posible seleccionar una candidatura con estatus actual '${postulacion.estatus}'.`
                };
            }

            // Control de concurrencia optimista sobre la postulación
            if (input.versionEsperada !== undefined && postulacion.version !== input.versionEsperada) {
                return {
                    success: false,
                    error: "La información de la candidatura fue modificada por otro usuario. Por favor recarga la página."
                };
            }

            // 2. Adquirir bloqueo pesimista en PostgreSQL sobre la fila de la Vacante
            const vacantesBloqueadas = await tx.$queryRaw<Array<{ id: number; numPosiciones: number; procesoConcluidoAt: Date | null }>>`
                SELECT id, "numPosiciones", "procesoConcluidoAt"
                FROM "Vacante"
                WHERE id = ${postulacion.vacanteId}
                FOR UPDATE
            `;

            if (!vacantesBloqueadas || vacantesBloqueadas.length === 0) {
                return { success: false, error: "No se pudo bloquear la vacante asociada." };
            }

            const vacanteFila = vacantesBloqueadas[0];

            if (vacanteFila.procesoConcluidoAt !== null) {
                return {
                    success: false,
                    error: "El proceso de selección para esta convocatoria ya ha concluido formalmente."
                };
            }

            // 3. Contar ocupación vigente bajo el bloqueo
            const asignacionesOcupadas = await tx.asignacionPlaza.count({
                where: {
                    vacanteId: postulacion.vacanteId,
                    postulacionId: { not: postulacion.id },
                    OR: [
                        { estatus: "CONFIRMADA" },
                        { estatus: "RESERVADA", expiraAt: { gt: ahora } }
                    ]
                }
            });

            const capacidadTotal = vacanteFila.numPosiciones > 0 ? vacanteFila.numPosiciones : 1;

            if (asignacionesOcupadas >= capacidadTotal) {
                return {
                    success: false,
                    error: `Capacidad agotada: Todas las plazas disponibles (${capacidadTotal}/${capacidadTotal}) están reservadas o confirmadas.`
                };
            }

            // 4. Crear o actualizar la AsignacionPlaza en estado RESERVADA
            const diasVigencia = input.diasVigenciaReserva || 3;
            const expiraAt = new Date(ahora.getTime() + diasVigencia * 24 * 60 * 60 * 1000);

            await tx.asignacionPlaza.upsert({
                where: { postulacionId: postulacion.id },
                create: {
                    vacanteId: postulacion.vacanteId,
                    postulacionId: postulacion.id,
                    estatus: "RESERVADA",
                    expiraAt: expiraAt,
                    version: 1
                },
                update: {
                    estatus: "RESERVADA",
                    expiraAt: expiraAt,
                    respondidaAt: null,
                    version: { increment: 1 }
                }
            });

            // 5. Actualizar la Postulacion a ACEPTADA
            const postActualizada = await tx.postulacion.update({
                where: { id: postulacion.id },
                data: {
                    estatus: EstatusPostulacion.ACEPTADA,
                    resueltaAt: ahora,
                    primeraVistaAt: postulacion.primeraVistaAt || ahora,
                    version: { increment: 1 }
                }
            });

            // 6. Registrar en bitácora de auditoría PostulacionEvento
            await tx.postulacionEvento.create({
                data: {
                    postulacionId: postulacion.id,
                    secuencia: postActualizada.version,
                    tipo: "ACEPTADA",
                    actorRol: RolUsuario.EMPRESA,
                    actorId: usuario.id,
                    estatusAnterior: postulacion.estatus,
                    estatusNuevo: EstatusPostulacion.ACEPTADA,
                    mensajePublico: input.mensajePublico || "Candidato seleccionado para una oferta de plaza reservada.",
                    notaInterna: input.notaInterna || null
                }
            });

            // 7. Actualización monotónica de BandejaEstado para el estudiante
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${postulacion.estudiante.usuarioId}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;

            // 8. Crear Notificacion in-app para el estudiante
            const fechaLimiteStr = expiraAt.toLocaleDateString("es-MX", {
                day: "numeric",
                month: "short",
                year: "numeric"
            });

            await tx.notificacion.create({
                data: {
                    usuarioId: postulacion.estudiante.usuarioId,
                    titulo: "🎉 ¡Oferta de plaza recibida!",
                    mensaje: `La empresa ${postulacion.vacante.empresa.nombre_comercial} te ha seleccionado para "${postulacion.vacante.titulo}". Tu plaza está reservada hasta el ${fechaLimiteStr}. Revisa tu bandeja para responder.`,
                    enlace: "/mis-postulaciones",
                    tipo: "GENERAL"
                }
            });

            // 9. Encolar evento Outbox para envío de correo transaccional
            const dedupKey = `oferta-plaza:${postulacion.id}:${postActualizada.version}`;
            await tx.outboxEvento.create({
                data: {
                    tipo: "CAMBIO_ESTATUS",
                    postulacionId: postulacion.id,
                    destinatarioEmail: postulacion.estudiante.usuario.correo,
                    destinatarioNombre: `${postulacion.estudiante.nombre} ${postulacion.estudiante.apellidoPaterno}`,
                    asunto: `Oferta de plaza: ${postulacion.vacante.titulo} - ${postulacion.vacante.empresa.nombre_comercial}`,
                    titulo: "¡Has sido seleccionado/a para una oferta de plaza!",
                    mensaje: `La empresa ${postulacion.vacante.empresa.nombre_comercial} ha evaluado favorablemente tu postulación y te ofrece una plaza para "${postulacion.vacante.titulo}".\n\nTu plaza se encuentra reservada temporalmente hasta el ${fechaLimiteStr}. Por favor ingresa a Joby para revisar los detalles y confirmar o declinar la oferta.`,
                    enlace: "/mis-postulaciones",
                    enlaceTexto: "Revisar Oferta de Plaza",
                    tipoColor: "SUCCESS",
                    claveDeduplicacion: dedupKey,
                    notBefore: ahora,
                    estado: "PENDIENTE"
                }
            });

            // 10. Emisión de Invitación de Chat con consentimiento (SolicitudContacto)
            // Se asegura de no romper preferencias de privacidad del alumno
            let estudiantePerfilId = postulacion.estudiante.perfilComunidad?.id;
            if (!estudiantePerfilId) {
                const nuevoPerfil = await tx.perfilComunidad.create({
                    data: {
                        estudianteId: postulacion.estudiante.id,
                        presenciaSocialActiva: false,
                        permitirPropuestas: false,
                        mostrarEnInternet: false
                    }
                });
                estudiantePerfilId = nuevoPerfil.id;
            }

            let empresaPerfilId = postulacion.vacante.empresa.perfilComunidad?.id;
            if (!empresaPerfilId) {
                const nuevoPerfilEmpresa = await tx.perfilComunidad.create({
                    data: {
                        empresaId: postulacion.vacante.empresa.id,
                        presenciaSocialActiva: true,
                        permitirPropuestas: true,
                        mostrarEnInternet: true
                    }
                });
                empresaPerfilId = nuevoPerfilEmpresa.id;
            }

            // Verificar si ya existe conversación activa para esta postulación
            const convExistente = await tx.conversacion.findFirst({
                where: {
                    postulacionId: postulacion.id,
                    estatus: "ACTIVA"
                }
            });

            // Verificar si ya existe invitación pendiente vigente
            const solicitudPendiente = await tx.solicitudContacto.findFirst({
                where: {
                    postulacionId: postulacion.id,
                    emisorPerfilId: empresaPerfilId,
                    receptorPerfilId: estudiantePerfilId,
                    estatus: "PENDIENTE",
                    expiraAt: { gt: ahora }
                }
            });

            if (!convExistente && !solicitudPendiente) {
                await tx.solicitudContacto.create({
                    data: {
                        emisorPerfilId: empresaPerfilId,
                        receptorPerfilId: estudiantePerfilId,
                        contexto: "POSTULACION",
                        postulacionId: postulacion.id,
                        vacanteId: postulacion.vacanteId,
                        mensaje: `Hola ${postulacion.estudiante.nombre}, hemos seleccionado tu expediente para la vacante "${postulacion.vacante.titulo}" y te enviamos esta invitación para coordinar el proceso.`,
                        estatus: "PENDIENTE",
                        expiraAt: new Date(ahora.getTime() + 14 * 24 * 60 * 60 * 1000)
                    }
                });
            }

            return {
                success: true,
                message: `Candidato seleccionado con éxito. Se reservó la plaza hasta el ${fechaLimiteStr} y se envió la invitación de contacto.`,
                plazasOcupadas: asignacionesOcupadas + 1,
                capacidadTotal
            };
        });

    } catch (error: any) {
        console.error("Error en seleccionarCandidatoService:", error);
        return {
            success: false,
            error: error?.message || "Error interno al procesar la selección del candidato."
        };
    }
}

