"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { revalidatePath } from "next/cache";

export async function crearTestimonioEstadiaAction(input: {
    experienciaId: number;
    calidadAprendizaje: number;
    apoyoTutorEmpresarial: number;
    ambienteLaboral: number;
    cumplimientoApoyos: number;
    recomiendaEstadia: boolean;
    comentario: string;
}) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Solo los estudiantes pueden emitir evaluaciones de estadías." };
    }

    const experiencia = await prisma.experienciaEstudiante.findUnique({
        where: { id: input.experienciaId },
        include: { empresa: true }
    });

    if (!experiencia) {
        return { success: false, error: "La experiencia seleccionada no existe." };
    }

    if (experiencia.estudianteId !== usuario.estudiante.id) {
        return { success: false, error: "No tienes permiso para evaluar sobre esta experiencia." };
    }

    // Regla de Oro / Axioma: La experiencia debe estar formalmente confirmada
    if (!["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION"].includes(experiencia.estatusConfirmacion)) {
        return {
            success: false,
            error: "Solo puedes publicar un testimonio u opinión si tu estadía o práctica ha sido formalmente acreditada por la empresa o la institución."
        };
    }

    if (!experiencia.empresaId) {
        return {
            success: false,
            error: "La empresa asociada no cuenta con un perfil registrado en Joby para recibir evaluaciones públicas."
        };
    }

    // Validar calificaciones 1 a 5
    const califs = [
        input.calidadAprendizaje,
        input.apoyoTutorEmpresarial,
        input.ambienteLaboral,
        input.cumplimientoApoyos
    ];
    for (const c of califs) {
        if (!Number.isInteger(c) || c < 1 || c > 5) {
            return { success: false, error: "Las calificaciones deben ser números enteros entre 1 y 5 estrellas." };
        }
    }

    const comentarioLimpio = (input.comentario || "").trim();
    if (comentarioLimpio.length < 15) {
        return { success: false, error: "El comentario debe contener al menos 15 caracteres." };
    }
    if (comentarioLimpio.length > 1000) {
        return { success: false, error: "El comentario no puede exceder 1,000 caracteres." };
    }

    const testimonio = await prisma.testimonioEmpresa.upsert({
        where: { experienciaId: experiencia.id },
        create: {
            empresaId: experiencia.empresaId,
            estudianteId: usuario.estudiante.id,
            experienciaId: experiencia.id,
            calidadAprendizaje: input.calidadAprendizaje,
            apoyoTutorEmpresarial: input.apoyoTutorEmpresarial,
            ambienteLaboral: input.ambienteLaboral,
            cumplimientoApoyos: input.cumplimientoApoyos,
            recomiendaEstadia: input.recomiendaEstadia,
            comentario: comentarioLimpio,
            publicado: true
        },
        update: {
            calidadAprendizaje: input.calidadAprendizaje,
            apoyoTutorEmpresarial: input.apoyoTutorEmpresarial,
            ambienteLaboral: input.ambienteLaboral,
            cumplimientoApoyos: input.cumplimientoApoyos,
            recomiendaEstadia: input.recomiendaEstadia,
            comentario: comentarioLimpio,
            publicado: true
        }
    });

    revalidatePath(`/perfil-publico-empresa/${experiencia.empresaId}`);
    revalidatePath("/perfil");

    return {
        success: true,
        testimonioId: testimonio.id,
        mensaje: "¡Testimonio publicado con éxito! Tu retroalimentación ayuda a futuros compañeros universitarios."
    };
}

export async function obtenerTestimoniosEmpresaAction(empresaId: number) {
    const testimonios = await prisma.testimonioEmpresa.findMany({
        where: {
            empresaId,
            publicado: true,
            ocultoPorModeracion: false
        },
        orderBy: { createdAt: "desc" },
        include: {
            estudiante: {
                select: {
                    nombre: true,
                    carrera: { select: { nombre: true } }
                }
            },
            experiencia: {
                select: {
                    puestoFuncion: true,
                    tipo: true,
                    estatusConfirmacion: true,
                    fechaInicio: true,
                    fechaFin: true
                }
            }
        }
    });

    const total = testimonios.length;
    if (total === 0) {
        return {
            success: true,
            testimonios: [],
            estadisticas: {
                total: 0,
                promedioGeneral: 0,
                promedioAprendizaje: 0,
                promedioTutor: 0,
                promedioAmbiente: 0,
                promedioApoyos: 0,
                porcentajeRecomienda: 0
            }
        };
    }

    const sumAprendizaje = testimonios.reduce((acc, t) => acc + t.calidadAprendizaje, 0);
    const sumTutor = testimonios.reduce((acc, t) => acc + t.apoyoTutorEmpresarial, 0);
    const sumAmbiente = testimonios.reduce((acc, t) => acc + t.ambienteLaboral, 0);
    const sumApoyos = testimonios.reduce((acc, t) => acc + t.cumplimientoApoyos, 0);
    const totalRecomiendan = testimonios.filter(t => t.recomiendaEstadia).length;

    const promedioAprendizaje = Number((sumAprendizaje / total).toFixed(1));
    const promedioTutor = Number((sumTutor / total).toFixed(1));
    const promedioAmbiente = Number((sumAmbiente / total).toFixed(1));
    const promedioApoyos = Number((sumApoyos / total).toFixed(1));
    const promedioGeneral = Number(((promedioAprendizaje + promedioTutor + promedioAmbiente + promedioApoyos) / 4).toFixed(1));
    const porcentajeRecomienda = Math.round((totalRecomiendan / total) * 100);

    return {
        success: true,
        testimonios,
        estadisticas: {
            total,
            promedioGeneral,
            promedioAprendizaje,
            promedioTutor,
            promedioAmbiente,
            promedioApoyos,
            porcentajeRecomienda
        }
    };
}

export async function obtenerMisExperienciasParaEvaluarAction() {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "No autenticado." };
    }

    const experiencias = await prisma.experienciaEstudiante.findMany({
        where: {
            estudianteId: usuario.estudiante.id,
            estatusConfirmacion: { in: ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION"] },
            empresaId: { not: null }
        },
        include: {
            empresa: {
                select: {
                    id: true,
                    nombre_comercial: true,
                    logo_url: true
                }
            },
            testimonio: true
        }
    });

    return {
        success: true,
        experiencias
    };
}
