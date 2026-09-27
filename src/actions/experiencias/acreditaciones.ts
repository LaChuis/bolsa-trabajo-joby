"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerOCrearPerfilComunidad } from "@/actions/comunidad/helpers";
import { revalidatePath } from "next/cache";

export interface EstadiaAcreditadaItem {
    id: number;
    postulacionId: number;
    puestoFuncion: string;
    tipo: string;
    fechaInicio: Date | string;
    fechaFin?: Date | string | null;
    esActual: boolean;
    estatusConfirmacion: string;
    habilidades: string[];
    competenciasAcreditadas: string[];
    ratingEmpresa?: number | null;
    comentarioEmpresa?: string | null;
    recordatorioEnviadoAt?: Date | string | null;
    acreditadaAt?: Date | string | null;
    compartidaEnMuro: boolean;
    puedeRecordar: boolean;
    horasRestantesCooldown: number;
    estaEnCurso?: boolean;
    esRechazada?: boolean;
    esConfirmada?: boolean;
    contadorRecordatorios?: number;
    empresa: {
        id: number;
        nombre_comercial: string;
        logo_url?: string | null;
        estatus_verificacion?: string;
    };
    vacante: {
        id: number;
        titulo: string;
        tipo_contrato: string;
        modalidad: string;
        habilidades_req: string[];
    };
}

/**
 * Obtiene todas las estadías y prácticas vinculadas a postulaciones aceptadas en Joby
 * para el estudiante autenticado. Si existe una postulación aceptada que aún no tiene
 * su registro de experiencia inicializado, lo auto-genera de forma segura.
 */
export async function obtenerEstadiasYPostulacionesAceptadasAction(): Promise<EstadiaAcreditadaItem[]> {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return [];
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!perfilInfo) {
        return [];
    }

    // 1. Obtener todas las postulaciones ACEPTADAS del estudiante
    const postulacionesAceptadas = await prisma.postulacion.findMany({
        where: {
            estudianteId: usuario.estudiante.id,
            estatus: "ACEPTADA"
        },
        include: {
            vacante: {
                include: {
                    empresa: {
                        select: {
                            id: true,
                            nombre_comercial: true,
                            logo_url: true,
                            estatus_verificacion: true
                        }
                    }
                }
            }
        },
        orderBy: { updatedAt: "desc" }
    });

    const resultado: EstadiaAcreditadaItem[] = [];
    const ahora = Date.now();
    const COOLDOWN_MS = 48 * 60 * 60 * 1000; // 48 horas

    // Buscar experiencias existentes vinculadas a estas postulaciones
    const postIds = postulacionesAceptadas.map(p => p.id);
    const expsExistentes = await prisma.experienciaEstudiante.findMany({
        where: {
            estudianteId: usuario.estudiante.id,
            postulacionId: { in: postIds }
        },
        include: {
            empresa: {
                select: {
                    id: true,
                    nombre_comercial: true,
                    logo_url: true,
                    estatus_verificacion: true
                }
            }
        }
    });

    const expsPorPostulacion = new Map<number, typeof expsExistentes[0]>();
    expsExistentes.forEach(e => {
        if (e.postulacionId) expsPorPostulacion.set(e.postulacionId, e);
    });

    for (const post of postulacionesAceptadas) {
        let exp = expsPorPostulacion.get(post.id);

        // 2. Si no tiene experiencia asociada, auto-inicializarla con los datos oficiales de la vacante
        if (!exp) {
            exp = await prisma.experienciaEstudiante.create({
                data: {
                    estudianteId: usuario.estudiante.id,
                    perfilId: perfilInfo.perfil.id,
                    empresaId: post.vacante.empresaId,
                    tipo: post.vacante.tipo_contrato === "ESTADIA" ? "ESTADIA_PRACTICAS" : "EMPLEO_FORMAL",
                    puestoFuncion: post.vacante.titulo,
                    fechaInicio: post.resueltaAt || post.createdAt,
                    fechaFin: null,
                    esActual: true,
                    habilidades: post.vacante.habilidades_req || [],
                    postulacionId: post.id,
                    estatusConfirmacion: "SOLICITADA_EMPRESA",
                    version: 1,
                    compartidaEnMuro: false
                },
                include: {
                    empresa: {
                        select: {
                            id: true,
                            nombre_comercial: true,
                            logo_url: true,
                            estatus_verificacion: true
                        }
                    }
                }
            });
        }

        // 3. Calcular estado de la estadía y reglas de recordatorio
        const esConfirmada = ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION", "ACREDITACION_AUTOMATICA"].includes(exp.estatusConfirmacion);
        const esRechazada = exp.estatusConfirmacion === "RECHAZADA_EMPRESA";

        const DIAS_MINIMOS_ESTADIA_MS = 30 * 24 * 60 * 60 * 1000;
        const fechaFinReal = exp.fechaFin ? new Date(exp.fechaFin).getTime() : null;
        const fechaInicioMs = new Date(exp.fechaInicio).getTime();
        const tiempoTranscurrido = ahora - fechaInicioMs;

        // Está en curso si tiene fechaFin en el futuro O han transcurrido menos de 30 días
        const estaEnCurso = (fechaFinReal !== null && fechaFinReal > ahora) || (fechaFinReal === null && tiempoTranscurrido < DIAS_MINIMOS_ESTADIA_MS);

        // Acreditación automática si tras 3 recordatorios (o 45 días tras fin) la empresa no ha respondido
        let estatusFinal = exp.estatusConfirmacion;
        if (!esConfirmada && !esRechazada && (exp.contadorRecordatorios >= 3 || (fechaFinReal !== null && ahora - fechaFinReal > 45 * 24 * 60 * 60 * 1000))) {
            await prisma.experienciaEstudiante.update({
                where: { id: exp.id },
                data: {
                    estatusConfirmacion: "ACREDITACION_AUTOMATICA",
                    acreditadaAt: new Date(),
                    comentarioEmpresa: "Acreditación emitida automáticamente al concluirse el periodo institucional de estadía."
                }
            });
            estatusFinal = "ACREDITACION_AUTOMATICA";
        }

        let puedeRecordar = true;
        let horasRestantesCooldown = 0;

        if (esConfirmada || esRechazada || estaEnCurso) {
            puedeRecordar = false;
        } else if (exp.recordatorioEnviadoAt) {
            const envioMs = new Date(exp.recordatorioEnviadoAt).getTime();
            const transcurrido = ahora - envioMs;
            if (transcurrido < COOLDOWN_MS) {
                puedeRecordar = false;
                horasRestantesCooldown = Math.max(1, Math.ceil((COOLDOWN_MS - transcurrido) / (1000 * 60 * 60)));
            }
        }

        resultado.push({
            id: exp.id,
            postulacionId: post.id,
            puestoFuncion: exp.puestoFuncion,
            tipo: exp.tipo,
            fechaInicio: exp.fechaInicio,
            fechaFin: exp.fechaFin,
            esActual: exp.esActual,
            estatusConfirmacion: estatusFinal,
            estaEnCurso,
            esRechazada,
            esConfirmada: ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION", "ACREDITACION_AUTOMATICA"].includes(estatusFinal),
            contadorRecordatorios: exp.contadorRecordatorios,
            habilidades: exp.habilidades,
            competenciasAcreditadas: exp.competenciasAcreditadas,
            ratingEmpresa: exp.ratingEmpresa,
            comentarioEmpresa: exp.comentarioEmpresa,
            recordatorioEnviadoAt: exp.recordatorioEnviadoAt,
            acreditadaAt: exp.acreditadaAt,
            compartidaEnMuro: exp.compartidaEnMuro,
            puedeRecordar,
            horasRestantesCooldown,
            empresa: exp.empresa || post.vacante.empresa,
            vacante: {
                id: post.vacante.id,
                titulo: post.vacante.titulo,
                tipo_contrato: post.vacante.tipo_contrato,
                modalidad: post.vacante.modalidad,
                habilidades_req: post.vacante.habilidades_req
            }
        });
    }

    return resultado;
}

/**
 * El estudiante envía un recordatorio ("ping") a la empresa para que acredite su estadía.
 * Aplica cooldown estricto de 48 horas e incrementa contadorRecordatorios.
 */
export async function recordarAcreditacionEmpresaAction(input: { experienciaId: number }) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Solo estudiantes autenticados pueden enviar recordatorios." };
    }

    const exp = await prisma.experienciaEstudiante.findUnique({
        where: { id: input.experienciaId },
        include: {
            empresa: {
                include: {
                    usuario: true
                }
            },
            estudiante: true
        }
    });

    if (!exp || exp.estudianteId !== usuario.estudiante.id) {
        return { success: false, error: "Registro de experiencia no encontrado." };
    }

    const estatusFinales = ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION", "ACREDITACION_AUTOMATICA"];
    if (estatusFinales.includes(exp.estatusConfirmacion)) {
        return { success: false, error: "Esta estadía ya cuenta con acreditación oficial." };
    }

    if (exp.estatusConfirmacion === "RECHAZADA_EMPRESA") {
        return { success: false, error: "La empresa ha concluido este registro sin otorgar acreditación." };
    }

    if (!exp.empresaId || !exp.empresa) {
        return { success: false, error: "Esta experiencia no está vinculada a una empresa registrada en Joby." };
    }

    const ahora = Date.now();
    const DIAS_MINIMOS_ESTADIA_MS = 30 * 24 * 60 * 60 * 1000;
    const fechaFinReal = exp.fechaFin ? new Date(exp.fechaFin).getTime() : null;
    const fechaInicioMs = new Date(exp.fechaInicio).getTime();
    const tiempoTranscurrido = ahora - fechaInicioMs;

    if ((fechaFinReal !== null && fechaFinReal > ahora) || (fechaFinReal === null && tiempoTranscurrido < DIAS_MINIMOS_ESTADIA_MS)) {
        return {
            success: false,
            error: "Tu estadía aún se encuentra en periodo activo. Podrás enviar un recordatorio formal cuando concluyan tus actividades."
        };
    }

    const COOLDOWN_MS = 48 * 60 * 60 * 1000;

    if (exp.recordatorioEnviadoAt) {
        const transcurrido = ahora - new Date(exp.recordatorioEnviadoAt).getTime();
        if (transcurrido < COOLDOWN_MS) {
            const horasRestantes = Math.max(1, Math.ceil((COOLDOWN_MS - transcurrido) / (1000 * 60 * 60)));
            return {
                success: false,
                error: `Ya enviaste un recordatorio recientemente. Podrás enviar el siguiente en ${horasRestantes} hora(s).`
            };
        }
    }

    const nuevoContador = (exp.contadorRecordatorios || 0) + 1;
    const nombreEstudiante = `${exp.estudiante.nombre} ${exp.estudiante.apellidoPaterno}`.trim();

    // Notificación in-app a la empresa
    if (exp.empresa.usuario?.id) {
        await prisma.notificacion.create({
            data: {
                usuarioId: exp.empresa.usuario.id,
                titulo: "Recordatorio de Acreditación de Estadía 🔔",
                mensaje: `${nombreEstudiante} te recuerda acreditar su estadía en '${exp.puestoFuncion}'. Puedes otorgar su insignia con un clic en tu panel.`,
                enlace: "/empresa/experiencias",
                tipo: "GENERAL"
            }
        });

        // Evento Outbox para envío de correo electrónico
        if (exp.empresa.usuario.correo) {
            await prisma.outboxEvento.create({
                data: {
                    tipo: "RECORDATORIO_ACREDITACION",
                    destinatarioEmail: exp.empresa.usuario.correo,
                    destinatarioNombre: exp.empresa.nombre_comercial,
                    asunto: `Recordatorio: Acreditación de estadía de ${nombreEstudiante}`,
                    titulo: "Acreditación de Estadía Pendiente",
                    mensaje: `Hola ${exp.empresa.nombre_comercial}, el estudiante ${nombreEstudiante} concluyó o está concluyendo su periodo en '${exp.puestoFuncion}'. Entra a Joby para validar sus competencias y otorgarle su insignia oficial en pocos segundos.`,
                    enlace: "/empresa/experiencias",
                    enlaceTexto: "Acreditar Alumno en Joby",
                    claveDeduplicacion: `recordatorio-acreditacion-${exp.id}-${Date.now()}`
                }
            });
        }
    }

    // Actualizar timestamp, contador y estatus
    await prisma.experienciaEstudiante.update({
        where: { id: exp.id },
        data: {
            recordatorioEnviadoAt: new Date(),
            contadorRecordatorios: nuevoContador,
            estatusConfirmacion: "SOLICITADA_EMPRESA"
        }
    });

    revalidatePath("/perfil");
    revalidatePath("/empresa/experiencias");

    return {
        success: true,
        mensaje: `Recordatorio (${nuevoContador}/3) enviado exitosamente a ${exp.empresa.nombre_comercial}.`
    };
}

export interface OtorgarInsigniaInput {
    experienciaId: number;
    competencias: string[];
    rating?: number;
    comentario?: string;
}

/**
 * La empresa emite la insignia oficial en un proceso ágil (5 segundos):
 * - Selecciona competencias demostradas (prellenadas de la vacante + blandas)
 * - Calificación opcional (1 a 5 estrellas)
 * - Comentario breve opcional de 1 línea
 */
export async function otorgarInsigniaEmpresaAction(input: OtorgarInsigniaInput) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.empresa || usuario.empresa.estatus_verificacion !== "APROBADA") {
        return { success: false, error: "Solo empresas aprobadas pueden otorgar insignias oficiales." };
    }

    const exp = await prisma.experienciaEstudiante.findUnique({
        where: { id: input.experienciaId },
        include: {
            estudiante: {
                include: {
                    usuario: true
                }
            },
            empresa: true
        }
    });

    if (!exp || exp.empresaId !== usuario.empresa.id) {
        return { success: false, error: "El registro de experiencia no corresponde a su empresa." };
    }

    // Limpiar competencias seleccionadas
    const competenciasLimpias = (input.competencias || [])
        .map(c => c.trim())
        .filter(c => c.length > 0);

    if (competenciasLimpias.length === 0) {
        return { success: false, error: "Debes seleccionar al menos una competencia acreditada." };
    }

    let ratingValido: number | null = null;
    if (input.rating !== undefined && input.rating !== null) {
        const r = Math.round(input.rating);
        if (r >= 1 && r <= 5) {
            ratingValido = r;
        }
    }

    const comentarioLimpio = (input.comentario || "").trim().slice(0, 300) || null;
    const perfilEmpresa = await obtenerOCrearPerfilComunidad(usuario);

    await prisma.$transaction(async (tx) => {
        // 1. Actualizar la experiencia con la insignia otorgada
        await tx.experienciaEstudiante.update({
            where: { id: exp.id },
            data: {
                estatusConfirmacion: "CONFIRMADA_EMPRESA",
                competenciasAcreditadas: competenciasLimpias,
                ratingEmpresa: ratingValido,
                comentarioEmpresa: comentarioLimpio,
                acreditadaAt: new Date()
            }
        });

        // 2. Registrar en la bitácora inmutable de confirmaciones
        await tx.confirmacionExperiencia.create({
            data: {
                experienciaId: exp.id,
                tipoConfirmador: "EMPRESA",
                confirmadorPerfilId: perfilEmpresa?.perfil.id || null,
                confirmadorUsuarioId: usuario.id,
                resultado: "CONFIRMADA_EMPRESA",
                motivo: comentarioLimpio || "Insignia oficial otorgada por la empresa.",
                versionConfirmada: exp.version
            }
        });

        // 3. Notificación in-app al estudiante
        if (exp.estudiante.usuario?.id) {
            await tx.notificacion.create({
                data: {
                    usuarioId: exp.estudiante.usuario.id,
                    titulo: "¡Insignia Oficial Otorgada! 🛡️",
                    mensaje: `¡Felicidades! ${usuario.empresa!.nombre_comercial} ha acreditado tu estadía en '${exp.puestoFuncion}' y te ha otorgado su insignia verificada.`,
                    enlace: "/perfil",
                    tipo: "GENERAL"
                }
            });

            // 4. Outbox email al estudiante
            if (exp.estudiante.usuario.correo) {
                await tx.outboxEvento.create({
                    data: {
                        tipo: "INSIGNIA_OTORGADA",
                        destinatarioEmail: exp.estudiante.usuario.correo,
                        destinatarioNombre: `${exp.estudiante.nombre} ${exp.estudiante.apellidoPaterno}`,
                        asunto: `¡Felicidades! Has recibido una Insignia Verificada de ${usuario.empresa!.nombre_comercial}`,
                        titulo: "Insignia de Estadía Acreditada",
                        mensaje: `La empresa ${usuario.empresa!.nombre_comercial} ha verificado formalmente tu participación y acreditado tus competencias en '${exp.puestoFuncion}'. Ya puedes exhibir tu insignia oficial en tu perfil de Joby.`,
                        enlace: "/perfil",
                        enlaceTexto: "Ver mi Insignia en Joby",
                        claveDeduplicacion: `insignia-otorgada-${exp.id}-${Date.now()}`
                    }
                });
            }
        }
    });

    revalidatePath("/perfil");
    revalidatePath("/empresa/experiencias");

    return {
        success: true,
        mensaje: `Insignia oficial otorgada con éxito a ${exp.estudiante.nombre} ${exp.estudiante.apellidoPaterno}.`
    };
}

