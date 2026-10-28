import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/perfil — Perfil del estudiante autenticado (móvil).
 * Requiere: Authorization: Bearer <token>, rol ESTUDIANTE.
 * Devuelve la información académica requerida:
 * - matrícula
 * - periodo académico (número y texto amigable)
 * - carrera (id y nombre)
 * - universidad (id, nombre, siglas y tipo_periodo)
 * y demás datos del estudiante para la app móvil.
 */
export async function GET(request: Request) {
    try {
        const session = await getSession(request);
        if (!session?.userId) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                id: true,
                correo: true,
                rol: true,
                activo: true,
                verifiedAt: true,
                deletedAt: true,
                estudiante: {
                    select: {
                        id: true,
                        nombre: true,
                        apellidoPaterno: true,
                        apellidoMaterno: true,
                        matricula: true,
                        foto_perfil_url: true,
                        estado: true,
                        municipio: true,
                        estatus_academico: true,
                        periodo_academico: true,
                        bio: true,
                        habilidades: true,
                        idiomas: true,
                        cv_url: true,
                        reubicacion: true,
                        tipos_contrato: true,
                        perfil_completado_at: true,
                        carrera: {
                            select: {
                                id: true,
                                nombre: true,
                            },
                        },
                        universidad: {
                            select: {
                                id: true,
                                nombre: true,
                                siglas: true,
                                tipo_periodo: true,
                            },
                        },
                    },
                },
            },
        });

        if (!usuario || !usuario.activo || usuario.deletedAt || usuario.rol !== "ESTUDIANTE" || !usuario.estudiante) {
            return NextResponse.json({ error: "No autorizado o perfil no encontrado" }, { status: 403 });
        }

        const est = usuario.estudiante;
        const nombreCompleto = `${est.nombre} ${est.apellidoPaterno}${
            est.apellidoMaterno ? ` ${est.apellidoMaterno}` : ""
        }`.trim();

        const tipoPeriodoTexto = est.universidad?.tipo_periodo
            ? est.universidad.tipo_periodo.toLowerCase()
            : "cuatrimestre";

        const periodoTexto = est.periodo_academico
            ? `${est.periodo_academico}° ${tipoPeriodoTexto}`
            : "No asignado";

        return NextResponse.json({
            success: true,
            data: {
                id: est.id,
                usuarioId: usuario.id,
                correo: usuario.correo,
                nombre: est.nombre,
                apellidoPaterno: est.apellidoPaterno,
                apellidoMaterno: est.apellidoMaterno,
                nombreCompleto,
                matricula: est.matricula,
                foto_perfil_url: est.foto_perfil_url,
                estatus_academico: est.estatus_academico,
                periodo_academico: est.periodo_academico,
                periodo_academico_texto: periodoTexto,
                carrera: est.carrera
                    ? {
                          id: est.carrera.id,
                          nombre: est.carrera.nombre,
                      }
                    : null,
                universidad: est.universidad
                    ? {
                          id: est.universidad.id,
                          nombre: est.universidad.nombre,
                          siglas: est.universidad.siglas,
                          tipo_periodo: est.universidad.tipo_periodo,
                      }
                    : null,
                estado: est.estado,
                municipio: est.municipio,
                bio: est.bio,
                habilidades: est.habilidades,
                idiomas: est.idiomas,
                cv_url: est.cv_url,
                reubicacion: est.reubicacion,
                tipos_contrato: est.tipos_contrato,
                perfil_completado_at: est.perfil_completado_at,
            },
        });
    } catch (error) {
        console.error("Error en GET /api/v1/perfil:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}

const updatePerfilSchema = z.object({
    bio: z.string().max(1000, "La biografía no puede exceder 1000 caracteres").optional(),
    habilidades: z.array(z.string()).optional(),
    idiomas: z.array(z.string()).optional(),
    municipio: z.string().max(100).optional(),
    estado: z.string().max(100).optional(),
});

/**
 * PATCH /api/v1/perfil — Actualizar campos del perfil del estudiante (móvil).
 * Requiere: Authorization: Bearer <token>, rol ESTUDIANTE.
 */
export async function PATCH(request: Request) {
    try {
        const session = await getSession(request);
        if (!session?.userId) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                id: true,
                rol: true,
                activo: true,
                deletedAt: true,
                estudiante: { select: { id: true } },
            },
        });

        if (!usuario || !usuario.activo || usuario.deletedAt || usuario.rol !== "ESTUDIANTE" || !usuario.estudiante) {
            return NextResponse.json({ error: "No autorizado" }, { status: 403 });
        }

        const body = await request.json().catch(() => null);
        const parsed = updatePerfilSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
                { status: 400 }
            );
        }

        const updated = await prisma.estudiante.update({
            where: { id: usuario.estudiante.id },
            data: {
                ...(parsed.data.bio !== undefined && { bio: parsed.data.bio }),
                ...(parsed.data.habilidades !== undefined && { habilidades: parsed.data.habilidades }),
                ...(parsed.data.idiomas !== undefined && { idiomas: parsed.data.idiomas }),
                ...(parsed.data.municipio !== undefined && { municipio: parsed.data.municipio }),
                ...(parsed.data.estado !== undefined && { estado: parsed.data.estado }),
            },
            select: {
                id: true,
                bio: true,
                habilidades: true,
                idiomas: true,
                municipio: true,
                estado: true,
            },
        });

        return NextResponse.json({
            success: true,
            data: updated,
        });
    } catch (error) {
        console.error("Error en PATCH /api/v1/perfil:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
