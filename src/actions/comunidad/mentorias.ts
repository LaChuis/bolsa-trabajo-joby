"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerOCrearPerfilComunidad, existeBloqueoBilateral } from "@/actions/comunidad/helpers";
import { revalidatePath } from "next/cache";
import { EstatusMentoria, EstatusSolicitudMentoria } from "@prisma/client";

export async function activarPerfilMentorAction(input: {
    areasExpertise: string[];
    bioMentoria: string;
    maxSesionesSemana?: number;
    estatus?: EstatusMentoria;
}) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Solo los estudiantes o egresados pueden registrarse como mentores." };
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!perfilInfo) {
        return { success: false, error: "No se identificó el perfil social." };
    }

    const bio = (input.bioMentoria || "").trim();
    if (bio.length < 15) {
        return { success: false, error: "La descripción de mentoría debe tener al menos 15 caracteres." };
    }

    const areas = (input.areasExpertise || []).map(a => a.trim()).filter(a => a.length > 0);
    if (areas.length === 0) {
        return { success: false, error: "Debes agregar al menos un área o habilidad de orientación (ej: Desarrollo Web, Entrevistas, Estadías)." };
    }

    const perfilMentor = await prisma.perfilMentor.upsert({
        where: { estudianteId: usuario.estudiante.id },
        create: {
            estudianteId: usuario.estudiante.id,
            perfilId: perfilInfo.perfil.id,
            areasExpertise: areas,
            bioMentoria: bio,
            maxSesionesSemana: input.maxSesionesSemana || 3,
            estatus: input.estatus || "DISPONIBLE"
        },
        update: {
            areasExpertise: areas,
            bioMentoria: bio,
            maxSesionesSemana: input.maxSesionesSemana || 3,
            estatus: input.estatus || "DISPONIBLE"
        }
    });

    revalidatePath("/comunidad/mentorias");

    return {
        success: true,
        perfilMentor,
        mensaje: "Perfil de mentor actualizado exitosamente."
    };
}

export async function obtenerMentoresDisponiblesAction(filtroArea?: string) {
    const usuario = await getUsuarioAutenticado();

    const where: any = {
        estatus: "DISPONIBLE"
    };

    if (filtroArea && filtroArea.trim()) {
        where.areasExpertise = {
            has: filtroArea.trim()
        };
    }

    const mentores = await prisma.perfilMentor.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
            estudiante: {
                select: {
                    id: true,
                    nombre: true,
                    apellidoPaterno: true,
                    foto_perfil_url: true,
                    estatus_academico: true,
                    periodo_academico: true,
                    carrera: { select: { id: true, nombre: true } }
                }
            },
            perfil: {
                select: { id: true }
            }
        }
    });

    return {
        success: true,
        mentores,
        usuarioId: usuario?.id,
        estudianteId: usuario?.estudiante?.id
    };
}

export async function solicitarMentoriaAction(input: {
    mentorId: number;
    tema: string;
    mensaje: string;
    fechaPropuesta?: string;
}) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Debes ser estudiante para solicitar una sesión de mentoría." };
    }

    const mentor = await prisma.perfilMentor.findUnique({
        where: { id: input.mentorId },
        include: {
            estudiante: {
                include: { usuario: true }
            }
        }
    });

    if (!mentor) {
        return { success: false, error: "El mentor seleccionado no existe." };
    }

    if (mentor.estatus !== "DISPONIBLE") {
        return { success: false, error: "El mentor no se encuentra disponible en este momento." };
    }

    // Regla: No auto-mentoría
    if (mentor.estudianteId === usuario.estudiante.id) {
        return { success: false, error: "No puedes solicitar una sesión de mentoría a ti mismo." };
    }

    const solicitantePerfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!solicitantePerfilInfo) {
        return { success: false, error: "No se identificó el perfil social del solicitante." };
    }

    // Bloqueo bilateral
    const hayBloqueo = await existeBloqueoBilateral(solicitantePerfilInfo.perfil.id, mentor.perfilId);
    if (hayBloqueo) {
        return { success: false, error: "No es posible solicitar mentoría a este perfil debido a restricciones de contacto." };
    }

    const temaLimpio = (input.tema || "").trim();
    if (temaLimpio.length < 5 || temaLimpio.length > 150) {
        return { success: false, error: "El tema debe tener entre 5 y 150 caracteres." };
    }

    const mensajeLimpio = (input.mensaje || "").trim();
    if (mensajeLimpio.length < 10 || mensajeLimpio.length > 400) {
        return { success: false, error: "El mensaje debe tener entre 10 y 400 caracteres." };
    }

    // Evitar URLs externas en la solicitud inicial (regla anti-spam / anti-evasión)
    const regexUrl = /(https?:\/\/|www\.)/i;
    if (regexUrl.test(mensajeLimpio) || regexUrl.test(temaLimpio)) {
        return { success: false, error: "No se permiten enlaces o URLs externas en la solicitud de orientación." };
    }

    // Verificar si ya existe solicitud pendiente
    const solicitudExistente = await prisma.solicitudMentoria.findFirst({
        where: {
            mentorId: mentor.id,
            solicitantePerfilId: solicitantePerfilInfo.perfil.id,
            estatus: "PENDIENTE"
        }
    });

    if (solicitudExistente) {
        return { success: false, error: "Ya tienes una solicitud de orientación pendiente con este mentor." };
    }

    const solicitud = await prisma.solicitudMentoria.create({
        data: {
            mentorId: mentor.id,
            mentorUsuarioId: mentor.estudiante.usuarioId,
            solicitantePerfilId: solicitantePerfilInfo.perfil.id,
            solicitanteUsuarioId: usuario.id,
            tema: temaLimpio,
            mensaje: mensajeLimpio,
            fechaPropuesta: input.fechaPropuesta ? new Date(input.fechaPropuesta) : null,
            estatus: "PENDIENTE"
        }
    });

    revalidatePath("/comunidad/mentorias");

    return {
        success: true,
        solicitudId: solicitud.id,
        mensaje: "Solicitud de mentoría enviada al compañero. Recibirás respuesta en tu bandeja."
    };
}

export async function responderSolicitudMentoriaAction(input: {
    solicitudId: number;
    respuesta: "ACEPTAR" | "RECHAZAR";
    feedbackMentor?: string;
}) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "No autorizado." };
    }

    const solicitud = await prisma.solicitudMentoria.findUnique({
        where: { id: input.solicitudId },
        include: {
            mentor: {
                include: {
                    estudiante: true,
                    perfil: true
                }
            },
            solicitantePerfil: true
        }
    });

    if (!solicitud) {
        return { success: false, error: "Solicitud no encontrada." };
    }

    if (solicitud.mentor.estudianteId !== usuario.estudiante.id) {
        return { success: false, error: "Solo el mentor asignado puede responder esta solicitud." };
    }

    if (solicitud.estatus !== "PENDIENTE") {
        return { success: false, error: `La solicitud ya se encuentra en estatus ${solicitud.estatus}.` };
    }

    if (input.respuesta === "RECHAZAR") {
        await prisma.solicitudMentoria.update({
            where: { id: solicitud.id },
            data: {
                estatus: "RECHAZADA",
                feedbackMentor: input.feedbackMentor?.trim() || null,
                respondidaAt: new Date()
            }
        });
        revalidatePath("/comunidad/mentorias");
        return { success: true, mensaje: "Solicitud de mentoría declinada amablemente." };
    }

    // Si ACEPTAR: Transacción atómica que crea conversación con contexto MENTORIA
    const resultado = await prisma.$transaction(async (tx) => {
        // 1. Crear la Conversacion
        const conversacion = await tx.conversacion.create({
            data: {
                contexto: "MENTORIA",
                solicitudMentoriaId: solicitud.id,
                postulacionId: null,
                vacanteId: null,
                estatus: "ACTIVA"
            }
        });

        // 2. Crear participantes
        await tx.participanteConversacion.createMany({
            data: [
                {
                    conversacionId: conversacion.id,
                    perfilId: solicitud.mentor.perfilId
                },
                {
                    conversacionId: conversacion.id,
                    perfilId: solicitud.solicitantePerfilId
                }
            ]
        });

        // 3. Primer mensaje del sistema
        await tx.mensaje.create({
            data: {
                conversacionId: conversacion.id,
                emisorPerfilId: solicitud.mentor.perfilId,
                emisorUsuarioId: usuario.id,
                secuencia: 1,
                cuerpo: `¡Hola! He aceptado tu solicitud de orientación sobre "${solicitud.tema}". Con gusto te apoyo.${input.feedbackMentor ? ` Nota: ${input.feedbackMentor}` : ""}`,
                claveIdempotencia: `mentoria_inicio_${solicitud.id}_${Date.now()}`
            }
        });

        // 4. Actualizar estado de la solicitud
        await tx.solicitudMentoria.update({
            where: { id: solicitud.id },
            data: {
                estatus: "ACEPTADA",
                feedbackMentor: input.feedbackMentor?.trim() || null,
                respondidaAt: new Date()
            }
        });

        return conversacion;
    });

    revalidatePath("/comunidad/mentorias");
    revalidatePath("/mensajes");

    return {
        success: true,
        conversacionId: resultado.id,
        mensaje: "¡Mentoría aceptada! Se ha habilitado una conversación privada para coordinar la sesión."
    };
}

export async function obtenerMisMentoriasAction() {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "No autenticado." };
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);

    const solicitudesEnviadas = await prisma.solicitudMentoria.findMany({
        where: {
            solicitantePerfilId: perfilInfo?.perfil.id
        },
        orderBy: { createdAt: "desc" },
        include: {
            mentor: {
                include: {
                    estudiante: {
                        select: {
                            nombre: true,
                            apellidoPaterno: true,
                            carrera: { select: { nombre: true } },
                            foto_perfil_url: true
                        }
                    }
                }
            },
            conversacion: {
                select: { id: true, estatus: true }
            }
        }
    });

    const miPerfilMentor = await prisma.perfilMentor.findUnique({
        where: { estudianteId: usuario.estudiante.id }
    });

    let solicitudesRecibidas: any[] = [];
    if (miPerfilMentor) {
        solicitudesRecibidas = await prisma.solicitudMentoria.findMany({
            where: {
                mentorId: miPerfilMentor.id
            },
            orderBy: { createdAt: "desc" },
            include: {
                solicitantePerfil: {
                    include: {
                        estudiante: {
                            select: {
                                nombre: true,
                                apellidoPaterno: true,
                                carrera: { select: { nombre: true } },
                                foto_perfil_url: true
                            }
                        }
                    }
                },
                conversacion: {
                    select: { id: true, estatus: true }
                }
            }
        });
    }

    return {
        success: true,
        solicitudesEnviadas,
        solicitudesRecibidas,
        miPerfilMentor
    };
}
