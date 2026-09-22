"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { revalidatePath } from "next/cache";

export async function obtenerFeriasActivasAction() {
    const usuario = await getUsuarioAutenticado();

    const ferias = await prisma.feriaEmpleo.findMany({
        where: {
            estatus: { in: ["PROXIMA", "EN_CURSO"] }
        },
        orderBy: { fechaInicio: "asc" },
        include: {
            _count: {
                select: {
                    empresas: true,
                    asistentes: true
                }
            }
        }
    });

    let inscripcionesUsuario: number[] = [];
    if (usuario && usuario.estudiante) {
        const inscripciones = await prisma.inscripcionFeriaEstudiante.findMany({
            where: { estudianteId: usuario.estudiante.id },
            select: { feriaId: true }
        });
        inscripcionesUsuario = inscripciones.map(i => i.feriaId);
    }

    return {
        success: true,
        ferias,
        inscripcionesUsuario,
        esEstudiante: !!usuario?.estudiante,
        esEmpresa: !!usuario?.empresa
    };
}

export async function obtenerDetalleFeriaAction(feriaId: number) {
    const usuario = await getUsuarioAutenticado();

    const feria = await prisma.feriaEmpleo.findUnique({
        where: { id: feriaId },
        include: {
            empresas: {
                include: {
                    empresa: {
                        select: {
                            id: true,
                            nombre_comercial: true,
                            descripcion: true,
                            logo_url: true,
                            estado: true,
                            municipio: true,
                            vacantes: {
                                where: { estatus: "ABIERTA" },
                                select: {
                                    id: true,
                                    titulo: true,
                                    tipo_contrato: true,
                                    modalidad: true,
                                    habilidades_req: true,
                                    sueldo_min: true,
                                    sueldo_max: true
                                }
                            }
                        }
                    }
                }
            },
            _count: {
                select: { asistentes: true }
            }
        }
    });

    if (!feria) {
        return { success: false, error: "La feria seleccionada no existe." };
    }

    let estaInscrito = false;
    if (usuario?.estudiante) {
        const inscripcion = await prisma.inscripcionFeriaEstudiante.findUnique({
            where: {
                feriaId_estudianteId: {
                    feriaId: feria.id,
                    estudianteId: usuario.estudiante.id
                }
            }
        });
        estaInscrito = !!inscripcion;
    }

    let empresaParticipando = false;
    if (usuario?.empresa) {
        const part = await prisma.participacionFeriaEmpresa.findUnique({
            where: {
                feriaId_empresaId: {
                    feriaId: feria.id,
                    empresaId: usuario.empresa.id
                }
            }
        });
        empresaParticipando = !!part;
    }

    return {
        success: true,
        feria,
        estaInscrito,
        empresaParticipando,
        usuarioId: usuario?.id,
        esEstudiante: !!usuario?.estudiante,
        esEmpresa: !!usuario?.empresa
    };
}

export async function inscribirseFeriaAction(feriaId: number) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Solo los estudiantes registrados pueden inscribirse a las ferias." };
    }

    const feria = await prisma.feriaEmpleo.findUnique({
        where: { id: feriaId }
    });

    if (!feria) {
        return { success: false, error: "Feria no encontrada." };
    }

    await prisma.inscripcionFeriaEstudiante.upsert({
        where: {
            feriaId_estudianteId: {
                feriaId: feria.id,
                estudianteId: usuario.estudiante.id
            }
        },
        create: {
            feriaId: feria.id,
            estudianteId: usuario.estudiante.id
        },
        update: {}
    });

    revalidatePath("/ferias");
    revalidatePath(`/ferias/${feriaId}`);

    return {
        success: true,
        mensaje: "¡Te has inscrito exitosamente a la Feria de Empleo y Estadías UTCH!"
    };
}

export async function registrarParticipacionEmpresaAction(input: {
    feriaId: number;
    standMensaje?: string;
    vacantesDestacadasIds?: number[];
}) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.empresa) {
        return { success: false, error: "Solo las empresas registradas pueden participar con stand en la feria." };
    }

    if (usuario.empresa.estatus_verificacion !== "APROBADA") {
        return { success: false, error: "Tu empresa debe estar validada y aprobada por la UT Chetumal para tener stand en la feria." };
    }

    const feria = await prisma.feriaEmpleo.findUnique({
        where: { id: input.feriaId }
    });

    if (!feria) {
        return { success: false, error: "Feria no encontrada." };
    }

    await prisma.participacionFeriaEmpresa.upsert({
        where: {
            feriaId_empresaId: {
                feriaId: feria.id,
                empresaId: usuario.empresa.id
            }
        },
        create: {
            feriaId: feria.id,
            empresaId: usuario.empresa.id,
            standMensaje: input.standMensaje?.trim() || null,
            vacantesDestacadasIds: input.vacantesDestacadasIds || []
        },
        update: {
            standMensaje: input.standMensaje?.trim() || null,
            vacantesDestacadasIds: input.vacantesDestacadasIds || []
        }
    });

    revalidatePath("/ferias");
    revalidatePath(`/ferias/${input.feriaId}`);

    return {
        success: true,
        mensaje: "¡Stand virtual de la empresa configurado exitosamente para la feria!"
    };
}
