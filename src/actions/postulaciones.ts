"use server"

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { revalidatePath } from "next/cache";
import { esVisibleParaEstudiantes } from "@/lib/vacanteEstatus";
import { calcularProgresoEstudiante } from "@/lib/perfilEstudiante";
import { construirSnapshotPerfil, construirSnapshotVacante } from "@/lib/postulaciones/snapshot";
import { EstatusPostulacion, RolUsuario } from "@prisma/client";
import { encodeId } from "@/lib/utils/hash";
import { seleccionarCandidatoService } from "@/lib/postulaciones/seleccionarCandidato";
import { limpiarIntencionPostular } from "@/lib/intentPostulacion";
import { validarMensajePostulacion } from "@/lib/reglasPostulacion";

const CINCO_MINUTOS_MS = 5 * 60 * 1000;

/**
 * 1. Postularse o editar postulación existente dentro del periodo de gracia de 5 minutos.
 */
export async function postularVacanteAction(formData: FormData) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
            exigirVerificado: true,
        });

        if (!usuario || !usuario.estudiante) {
            return { error: "Debes iniciar sesión con una cuenta de estudiante activa y verificada para postularte." };
        }

        const estudiante = usuario.estudiante;

        // Regla D03: Verificar estatus académico permitido
        if (estudiante.estatus_academico === "INACTIVO") {
            return { error: "Tu estatus académico actual no permite enviar postulaciones." };
        }

        // Regla D02: Requisitos de perfil completo
        const { progreso, faltantes } = calcularProgresoEstudiante(estudiante);
        if (progreso < 100 && !estudiante.perfil_completado_at) {
            return { error: `Tu perfil debe estar completo al 100%. Te falta: ${faltantes.join(", ")}.` };
        }

        const vacanteIdStr = formData.get("vacanteId") as string;
        const opcionCV = formData.get("opcionCV") as string; // "perfil" o "nuevo"
        const vacanteId = parseInt(vacanteIdStr);

        if (isNaN(vacanteId)) {
            return { error: "Identificador de vacante inválido." };
        }

        const vacante = await prisma.vacante.findUnique({
            where: { id: vacanteId },
            include: {
                empresa: {
                    include: {
                        usuario: { select: { id: true, correo: true } }
                    }
                }
            },
        });

        if (!vacante) {
            return { error: "La vacante no existe o ya no está disponible." };
        }

        if (!esVisibleParaEstudiantes(vacante)) {
            return {
                error: "Esta convocatoria ya no acepta postulaciones (cerrada, pausada o vencida).",
            };
        }

        // Verificar postulación existente
        const postulacionExistente = await prisma.postulacion.findUnique({
            where: {
                estudianteId_vacanteId: { estudianteId: estudiante.id, vacanteId }
            }
        });

        const ahora = Date.now();

        if (postulacionExistente) {
            const editableHasta = new Date(postulacionExistente.editableHasta).getTime();
            const tiempoRestante = editableHasta - ahora;

            // Si ya no está en gracia o ya fue procesada por la empresa
            if (postulacionExistente.estatus !== EstatusPostulacion.ENVIADA && postulacionExistente.estatus !== EstatusPostulacion.CANCELADA) {
                return { error: "La empresa ya está revisando tu postulación y no es posible editarla." };
            }

            if (tiempoRestante <= 0) {
                return { error: "El período de gracia de 5 minutos para modificar esta postulación ha expirado." };
            }
        }

        // Manejo del CV Snapshot
        let cvSnapshotPath: string | null = null;

        if (opcionCV === "perfil") {
            if (!estudiante.cv_url) {
                return { error: "No tienes un CV registrado en tu perfil. Por favor sube uno nuevo." };
            }
            cvSnapshotPath = estudiante.cv_url;
        } else {
            const nuevoCV = formData.get("nuevo_cv") as File | null;
            if (!nuevoCV || nuevoCV.size === 0) {
                return { error: "Debes seleccionar un archivo PDF para tu currículum." };
            }

            // Validaciones de seguridad para el archivo
            const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
            if (nuevoCV.size > MAX_SIZE) {
                return { error: "El archivo excede el tamaño máximo permitido de 5 MB." };
            }

            const buffer = Buffer.from(await nuevoCV.arrayBuffer());
            // Validar cabecera mágica de PDF (%PDF-)
            if (buffer.length < 4 || buffer.toString("ascii", 0, 4) !== "%PDF") {
                return { error: "El archivo proporcionado no es un PDF válido." };
            }

            const base64Data = buffer.toString("base64");
            cvSnapshotPath = `data:application/pdf;base64,${base64Data}`;
        }

        const perfilSnapshotV2 = construirSnapshotPerfil(estudiante);
        const vacanteSnapshot = construirSnapshotVacante(vacante);

        // Regla D01: 5 minutos de gracia
        const editableHasta = postulacionExistente
            ? postulacionExistente.editableHasta
            : new Date(ahora + CINCO_MINUTOS_MS);

        // Transacción atómica
        await prisma.$transaction(async (tx) => {
            const post = await tx.postulacion.upsert({
                where: {
                    estudianteId_vacanteId: { estudianteId: estudiante.id, vacanteId }
                },
                create: {
                    estudianteId: estudiante.id,
                    vacanteId,
                    estatus: EstatusPostulacion.ENVIADA,
                    editableHasta,
                    version: 1,
                    cv_url_snapshot: cvSnapshotPath,
                    perfil_snapshot: perfilSnapshotV2 as any,
                    vacante_snapshot: vacanteSnapshot as any,
                },
                update: {
                    estatus: EstatusPostulacion.ENVIADA,
                    version: { increment: 1 },
                    canceladaAt: null,
                    cv_url_snapshot: cvSnapshotPath,
                    perfil_snapshot: perfilSnapshotV2 as any,
                    vacante_snapshot: vacanteSnapshot as any,
                    updatedAt: new Date(),
                }
            });

            // Registrar evento de auditoría
            await tx.postulacionEvento.create({
                data: {
                    postulacionId: post.id,
                    secuencia: post.version,
                    tipo: postulacionExistente ? "EDITADA" : "CREADA",
                    actorRol: RolUsuario.ESTUDIANTE,
                    actorId: usuario.id,
                    estatusAnterior: postulacionExistente ? postulacionExistente.estatus : null,
                    estatusNuevo: EstatusPostulacion.ENVIADA,
                    mensajePublico: postulacionExistente
                        ? "Postulación actualizada por el estudiante durante el período de gracia."
                        : "Postulación enviada por el estudiante.",
                }
            });

            // Crear o actualizar Outbox para avisar a la empresa cuando venza la gracia (Regla D01)
            const deduplicationKey = `postulacion-disponible:${post.id}`;
            await tx.outboxEvento.upsert({
                where: { claveDeduplicacion: deduplicationKey },
                create: {
                    tipo: "POSTULACION_DISPONIBLE",
                    postulacionId: post.id,
                    destinatarioEmail: vacante.empresa.usuario.correo,
                    destinatarioNombre: vacante.empresa.nombre_comercial,
                    asunto: `Nueva postulación para: ${vacante.titulo}`,
                    titulo: "¡Tienes una nueva postulación!",
                    mensaje: `Un alumno ha completado su postulación para la vacante "${vacante.titulo}". Ya puedes revisar su expediente completo en tu panel.`,
                    enlace: `/empresa/candidatos/${encodeId(vacante.id)}`,
                    enlaceTexto: "Ver Candidatos",
                    tipoColor: "SUCCESS",
                    claveDeduplicacion: deduplicationKey,
                    notBefore: editableHasta,
                    estado: "PENDIENTE",
                },
                update: {
                    notBefore: editableHasta,
                    estado: "PENDIENTE",
                    intentos: 0,
                    ultimoError: null,
                }
            });
        });

        revalidatePath("/inicio");
        revalidatePath("/mis-postulaciones");
        revalidatePath(`/empresa/candidatos/${encodeId(vacanteId)}`);

        await limpiarIntencionPostular();

        return {
            success: true,
            message: postulacionExistente
                ? "¡Postulación actualizada correctamente! Puedes seguir modificándola dentro del plazo de gracia."
                : "¡Postulación enviada con éxito! Tienes 5 minutos de gracia para hacer ajustes o cancelarla.",
        };

    } catch (error: any) {
        console.error("Error postular:", error);
        return { error: "Error al procesar la postulación: " + (error?.message || "Error interno.") };
    }
}


/**
 * 2. Cancelar postulación de forma lógica (Regla H01 y D04).
 */
export async function cancelarPostulacionAction(postulacionId: number) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
        });

        if (!usuario?.estudiante) {
            return { error: "No autorizado: Debes ser el estudiante titular de la postulación." };
        }

        const postulacion = await prisma.postulacion.findUnique({
            where: { id: postulacionId },
            include: { vacante: true }
        });

        if (!postulacion) return { error: "Postulación no encontrada." };

        // Regla H01: Verificación estricta de propiedad
        if (postulacion.estudianteId !== usuario.estudiante.id) {
            return { error: "Acceso denegado: Esta postulación pertenece a otro estudiante." };
        }

        // Regla D01 / D05: Solo dentro de los 5 minutos de gracia
        const editableHasta = new Date(postulacion.editableHasta).getTime();
        const ahora = Date.now();

        if (postulacion.estatus !== EstatusPostulacion.ENVIADA) {
            return { error: "No se puede cancelar: La postulación ya no está en estado editable." };
        }

        if (ahora >= editableHasta) {
            return { error: "Bloqueado: El tiempo de gracia de 5 minutos ha expirado." };
        }

        // Cancelación lógica transaccional
        await prisma.$transaction(async (tx) => {
            const updated = await tx.postulacion.update({
                where: { id: postulacionId },
                data: {
                    estatus: EstatusPostulacion.CANCELADA,
                    canceladaAt: new Date(),
                    version: { increment: 1 },
                }
            });

            await tx.postulacionEvento.create({
                data: {
                    postulacionId,
                    secuencia: updated.version,
                    tipo: "CANCELADA",
                    actorRol: RolUsuario.ESTUDIANTE,
                    actorId: usuario.id,
                    estatusAnterior: EstatusPostulacion.ENVIADA,
                    estatusNuevo: EstatusPostulacion.CANCELADA,
                    mensajePublico: "Postulación cancelada por el estudiante durante el período de gracia.",
                }
            });

            // Si había un Outbox pendiente para avisar a la empresa, marcarlo como OMITIDO
            await tx.outboxEvento.updateMany({
                where: {
                    claveDeduplicacion: `postulacion-disponible:${postulacionId}`,
                    estado: "PENDIENTE",
                },
                data: {
                    estado: "OMITIDO",
                    ultimoError: "Cancelada por el estudiante antes del fin de gracia.",
                }
            });
        });

        revalidatePath("/mis-postulaciones");
        revalidatePath(`/empresa/candidatos/${encodeId(postulacion.vacanteId)}`);
        return { success: true, message: "Postulación cancelada correctamente." };

    } catch (error: any) {
        console.error("Error cancelar postulación:", error);
        return { error: "Error al cancelar la postulación." };
    }
}

/**
 * 3. Reactivar una postulación cancelada dentro del mismo plazo original de 5 minutos (Regla D04).
 */
export async function reactivarPostulacionAction(postulacionId: number) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
        });

        if (!usuario?.estudiante) {
            return { error: "No autorizado." };
        }

        const postulacion = await prisma.postulacion.findUnique({
            where: { id: postulacionId },
            include: { vacante: true }
        });

        if (!postulacion) return { error: "Postulación no encontrada." };

        if (postulacion.estudianteId !== usuario.estudiante.id) {
            return { error: "No autorizado para reactivar esta postulación." };
        }

        if (postulacion.estatus !== EstatusPostulacion.CANCELADA) {
            return { error: "La postulación no está cancelada." };
        }

        const editableHasta = new Date(postulacion.editableHasta).getTime();
        const ahora = Date.now();

        if (ahora >= editableHasta) {
            return { error: "El tiempo de gracia original de 5 minutos ha expirado. Ya no es posible reactivarla." };
        }

        if (!esVisibleParaEstudiantes(postulacion.vacante)) {
            return { error: "La convocatoria ya no acepta postulaciones." };
        }

        await prisma.$transaction(async (tx) => {
            const updated = await tx.postulacion.update({
                where: { id: postulacionId },
                data: {
                    estatus: EstatusPostulacion.ENVIADA,
                    canceladaAt: null,
                    version: { increment: 1 },
                }
            });

            await tx.postulacionEvento.create({
                data: {
                    postulacionId,
                    secuencia: updated.version,
                    tipo: "REACTIVADA",
                    actorRol: RolUsuario.ESTUDIANTE,
                    actorId: usuario.id,
                    estatusAnterior: EstatusPostulacion.CANCELADA,
                    estatusNuevo: EstatusPostulacion.ENVIADA,
                    mensajePublico: "Postulación reactivada por el estudiante.",
                }
            });

            // Reactivar evento de Outbox
            await tx.outboxEvento.updateMany({
                where: {
                    claveDeduplicacion: `postulacion-disponible:${postulacionId}`,
                },
                data: {
                    estado: "PENDIENTE",
                    ultimoError: null,
                }
            });
        });

        revalidatePath("/mis-postulaciones");
        return { success: true, message: "Postulación reactivada con éxito." };

    } catch (error: any) {
        return { error: "Error al reactivar la postulación." };
    }
}

/**
 * 4. Empresa registra primera lectura del expediente (Transición ENVIADA -> VISTA).
 */
export async function marcarPostulacionVistaAction(postulacionId: number) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.EMPRESA],
        });

        if (!usuario?.empresa) return { success: false, error: "No autorizado" };

        const postulacion = await prisma.postulacion.findUnique({
            where: { id: postulacionId },
            include: { vacante: true }
        });

        if (!postulacion || postulacion.vacante.empresaId !== usuario.empresa.id) {
            return { success: false, error: "Postulación no encontrada o no pertenece a tu empresa" };
        }

        // Si ya pasó el periodo de gracia y el estatus es ENVIADA, marcar como VISTA
        const ahora = Date.now();
        const editableHasta = new Date(postulacion.editableHasta).getTime();

        if (ahora < editableHasta || postulacion.estatus === EstatusPostulacion.CANCELADA) {
            return { success: false, error: "La postulación aún está en período de gracia o fue cancelada." };
        }

        if (postulacion.estatus === EstatusPostulacion.ENVIADA) {
            await prisma.$transaction(async (tx) => {
                const updated = await tx.postulacion.update({
                    where: { id: postulacionId },
                    data: {
                        estatus: EstatusPostulacion.VISTA,
                        primeraVistaAt: postulacion.primeraVistaAt || new Date(),
                        version: { increment: 1 },
                    }
                });

                await tx.postulacionEvento.create({
                    data: {
                        postulacionId,
                        secuencia: updated.version,
                        tipo: "VISTA",
                        actorRol: RolUsuario.EMPRESA,
                        actorId: usuario.id,
                        estatusAnterior: EstatusPostulacion.ENVIADA,
                        estatusNuevo: EstatusPostulacion.VISTA,
                        mensajePublico: "La empresa ha visualizado el expediente del candidato.",
                    }
                });
            });

            revalidatePath(`/empresa/candidatos/${encodeId(postulacion.vacanteId)}`);
            revalidatePath("/mis-postulaciones");
        }

        return { success: true };
    } catch (error) {
        return { success: false, error: "Error al marcar como vista." };
    }
}

/**
 * 5. Empresa actualiza el estatus de la candidatura (EN_REVISION, ACEPTADA, RECHAZADA)
 */
export async function cambiarEstatusPostulacionAction({
    postulacionId,
    nuevoEstatus,
    mensajePublico,
    notaInterna,
    versionEsperada,
}: {
    postulacionId: number;
    nuevoEstatus: EstatusPostulacion;
    mensajePublico?: string;
    notaInterna?: string;
    versionEsperada?: number;
}) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.EMPRESA],
        });

        if (!usuario?.empresa) return { error: "Acceso denegado: Solo empresas aprobadas pueden calificar candidatos." };

        const validacionMensaje = validarMensajePostulacion(mensajePublico ?? "");
        if (!validacionMensaje.ok) {
            return { error: validacionMensaje.mensaje };
        }
        const notaInternaVal = notaInterna?.trim();
        if (notaInternaVal && notaInternaVal.length > 1000) {
            return { error: "La nota interna supera el límite de 1000 caracteres." };
        }

        const postulacion = await prisma.postulacion.findUnique({
            where: { id: postulacionId },
            include: {
                vacante: true,
                estudiante: {
                    include: {
                        usuario: { select: { id: true, correo: true } }
                    }
                }
            }
        });

        if (!postulacion || postulacion.vacante.empresaId !== usuario.empresa.id) {
            return { error: "Candidatura no encontrada o no pertenece a tu empresa." };
        }

        // Regla D01: Debe haber terminado la gracia
        if (Date.now() < new Date(postulacion.editableHasta).getTime() || postulacion.estatus === EstatusPostulacion.CANCELADA) {
            return { error: "Esta candidatura aún no está disponible para evaluación." };
        }

        // Regla D09: ACEPTADA y RECHAZADA son finales en V1
        if (postulacion.estatus === EstatusPostulacion.ACEPTADA || postulacion.estatus === EstatusPostulacion.RECHAZADA) {
            return { error: "Esta candidatura ya tiene una resolución definitiva en V1 y no puede ser modificada." };
        }

        // Validar transiciones de estado permitidas
        const transicionesPermitidas: Record<string, EstatusPostulacion[]> = {
            ENVIADA: [EstatusPostulacion.VISTA, EstatusPostulacion.EN_REVISION, EstatusPostulacion.ACEPTADA, EstatusPostulacion.RECHAZADA],
            VISTA: [EstatusPostulacion.EN_REVISION, EstatusPostulacion.ACEPTADA, EstatusPostulacion.RECHAZADA],
            EN_REVISION: [EstatusPostulacion.ACEPTADA, EstatusPostulacion.RECHAZADA],
        };

        const permitidas = transicionesPermitidas[postulacion.estatus] || [];
        if (!permitidas.includes(nuevoEstatus)) {
            return { error: `Transición de estado no válida de ${postulacion.estatus} a ${nuevoEstatus}.` };
        }

        // Control de concurrencia optimista
        if (versionEsperada !== undefined && postulacion.version !== versionEsperada) {
            return { error: "La información de la candidatura fue actualizada por otro usuario. Por favor recarga la página." };
        }

        // Si el nuevo estatus es ACEPTADA, delegar al servicio transaccional con bloqueo FOR UPDATE y control de plazas
        if (nuevoEstatus === EstatusPostulacion.ACEPTADA) {
            const resSeleccion = await seleccionarCandidatoService({
                postulacionId,
                mensajePublico,
                notaInterna,
                versionEsperada,
            });

            if (!resSeleccion.success) {
                return { error: resSeleccion.error || "No fue posible seleccionar al candidato." };
            }

            revalidatePath(`/empresa/candidatos/${encodeId(postulacion.vacanteId)}`);
            revalidatePath(`/perfil-estudiante-snapshot/${encodeId(postulacionId)}`);
            revalidatePath("/mis-postulaciones");

            return {
                success: true,
                message: resSeleccion.message || "Candidato seleccionado con éxito."
            };
        }

        const ahora = new Date();
        const esResolucionFinal = nuevoEstatus === EstatusPostulacion.RECHAZADA;

        await prisma.$transaction(async (tx) => {
            const updated = await tx.postulacion.update({
                where: { id: postulacionId },
                data: {
                    estatus: nuevoEstatus,
                    resueltaAt: esResolucionFinal ? ahora : postulacion.resueltaAt,
                    primeraVistaAt: postulacion.primeraVistaAt || ahora,
                    version: { increment: 1 },
                }
            });

            // 1. Guardar evento de auditoría
            await tx.postulacionEvento.create({
                data: {
                    postulacionId,
                    secuencia: updated.version,
                    tipo: nuevoEstatus,
                    actorRol: RolUsuario.EMPRESA,
                    actorId: usuario.id,
                    estatusAnterior: postulacion.estatus,
                    estatusNuevo: nuevoEstatus,
                    mensajePublico: validacionMensaje.ok ? validacionMensaje.limpio : null,
                    notaInterna: notaInternaVal ?? null,
                }
            });

            // 2. Crear notificación interna para el estudiante
            const titulosNotif: Record<string, string> = {
                EN_REVISION: `Tu postulación está en revisión`,
                ACEPTADA: `¡Felicidades! Has sido seleccionado/a`,
                RECHAZADA: `Actualización de tu postulación`,
            };

            const tipoColor: Record<string, "GENERAL"> = {
                EN_REVISION: "GENERAL",
                ACEPTADA: "GENERAL",
                RECHAZADA: "GENERAL",
            };

            await tx.notificacion.create({
                data: {
                    usuarioId: postulacion.estudiante.usuario.id,
                    titulo: titulosNotif[nuevoEstatus] || `Postulación: ${nuevoEstatus}`,
                    mensaje: validacionMensaje.ok && validacionMensaje.limpio
                        ? validacionMensaje.limpio
                        : `La empresa ${usuario.empresa.nombre_comercial} ha cambiado el estado de tu postulación para "${postulacion.vacante.titulo}".`,
                    enlace: "/mis-postulaciones",
                    tipo: tipoColor[nuevoEstatus] || "INFO",
                }
            });

            // Actualizar revisión monotónica de BandejaEstado para el estudiante
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${postulacion.estudiante.usuario.id}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;

            // 3. Crear Outbox para enviar correo al estudiante
            const dedupKey = `postulacion-estatus:${postulacionId}:${nuevoEstatus}:${updated.version}`;
            await tx.outboxEvento.create({
                data: {
                    tipo: "CAMBIO_ESTATUS",
                    postulacionId,
                    destinatarioEmail: postulacion.estudiante.usuario.correo,
                    destinatarioNombre: `${postulacion.estudiante.nombre} ${postulacion.estudiante.apellidoPaterno}`,
                    asunto: `${titulosNotif[nuevoEstatus] || "Actualización de postulación"} - ${postulacion.vacante.titulo}`,
                    titulo: titulosNotif[nuevoEstatus] || `Estado: ${nuevoEstatus}`,
                    mensaje: mensajePublico
                        ? `${mensajePublico}\n\nEmpresa: ${usuario.empresa.nombre_comercial}\nVacante: ${postulacion.vacante.titulo}`
                        : `Tu candidatura para la vacante "${postulacion.vacante.titulo}" en ${usuario.empresa.nombre_comercial} ahora se encuentra en estado: ${nuevoEstatus}.`,
                    enlace: "/mis-postulaciones",
                    enlaceTexto: "Revisar en Joby",
                    tipoColor: tipoColor[nuevoEstatus] || "INFO",
                    claveDeduplicacion: dedupKey,
                    notBefore: ahora,
                    estado: "PENDIENTE",
                }
            });
        });

        revalidatePath(`/empresa/candidatos/${encodeId(postulacion.vacanteId)}`);
        revalidatePath(`/perfil-estudiante-snapshot/${encodeId(postulacionId)}`);
        revalidatePath("/mis-postulaciones");

        return { success: true, message: `Estatus actualizado a ${nuevoEstatus} con éxito.` };

    } catch (error: any) {
        console.error("Error al cambiar estatus:", error);
        return { error: "Error al actualizar el estatus de la postulación." };
    }
}

/**
 * 6. Verifica si el estudiante ya se ha postulado a una vacante.
 */
export async function verificarPostulacionExistente(vacanteId: number) {
    try {
        const usuario = await getUsuarioAutenticado({
            rolesPermitidos: [RolUsuario.ESTUDIANTE],
            exigirVerificado: false,
        });

        if (!usuario?.estudiante) return false;

        const postulacion = await prisma.postulacion.findUnique({
            where: {
                estudianteId_vacanteId: {
                    estudianteId: usuario.estudiante.id,
                    vacanteId
                }
            }
        });

        return postulacion !== null && postulacion.estatus !== EstatusPostulacion.CANCELADA;
    } catch (error) {
        return false;
    }
}

/**
 * 7. Estudiante confirma la oferta de plaza reservada.
 */
export async function confirmarOfertaPlazaAction(input: {
    asignacionId: number;
    versionEsperada?: number;
}) {
    const { confirmarOfertaPlazaService } = await import("@/lib/postulaciones/responderOfertaPlaza");
    const res = await confirmarOfertaPlazaService(input);
    if (res.success) {
        revalidatePath("/mis-postulaciones");
        revalidatePath("/inicio");
    }
    return res;
}

/**
 * 8. Estudiante declina la oferta de plaza reservada.
 */
export async function declinarOfertaPlazaAction(input: {
    asignacionId: number;
    versionEsperada?: number;
    motivoDeclinacion?: string;
}) {
    const { declinarOfertaPlazaService } = await import("@/lib/postulaciones/responderOfertaPlaza");
    const res = await declinarOfertaPlazaService(input);
    if (res.success) {
        revalidatePath("/mis-postulaciones");
        revalidatePath("/inicio");
    }
    return res;
}

