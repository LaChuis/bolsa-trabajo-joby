"use server";

import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerOCrearPerfilComunidad } from "./helpers";

const crearPublicacionSchema = z.object({
    contenido: z.string().min(5, "El contenido debe tener al menos 5 caracteres").max(2000, "Máximo 2,000 caracteres"),
    audiencia: z.enum(["COMUNIDAD_JOBY", "PUBLICA"]).default("COMUNIDAD_JOBY"),
    vacanteId: z.number().int().positive().optional().nullable(),
});

/**
 * Crea una publicación corporativa autorizada (solo empresas aprobadas en Fase 1).
 */
export async function crearPublicacionEmpresaAction(input: {
    contenido: string;
    audiencia?: "COMUNIDAD_JOBY" | "PUBLICA";
    vacanteId?: number | null;
}) {
    try {
        const usuario = await getUsuarioAutenticado({ rolesPermitidos: ["EMPRESA"] });
        if (!usuario || !usuario.empresa) {
            return { error: "Solo los representantes de empresas pueden publicar en esta fase." };
        }

        if (usuario.empresa.estatus_verificacion !== "APROBADA") {
            return { error: "La empresa debe estar aprobada por Joby para publicar." };
        }

        const resolved = await obtenerOCrearPerfilComunidad(usuario);
        if (!resolved) {
            return { error: "No se pudo resolver el perfil social de la empresa." };
        }

        const parsed = crearPublicacionSchema.safeParse(input);
        if (!parsed.success) {
            return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
        }

        // Si se incluye una vacante, verificar que pertenezca a la empresa y esté ABIERTA
        if (parsed.data.vacanteId) {
            const vacante = await prisma.vacante.findUnique({
                where: { id: parsed.data.vacanteId }
            });

            if (!vacante || vacante.empresaId !== usuario.empresa.id) {
                return { error: "La vacante especificada no pertenece a tu empresa." };
            }

            if (vacante.estatus !== "ABIERTA") {
                return { error: "Solo puedes enlazar vacantes con estatus ABIERTA." };
            }
        }

        const publicacion = await prisma.publicacion.create({
            data: {
                autorPerfilId: resolved.perfil.id,
                creadoPorUsuarioId: usuario.id,
                empresaId: usuario.empresa.id,
                contenido: parsed.data.contenido.trim(),
                audiencia: parsed.data.audiencia,
                vacanteId: parsed.data.vacanteId || null,
            }
        });

        revalidatePath("/comunidad");
        revalidatePath(`/perfil-publico-empresa/${usuario.empresa.id}`);

        return {
            success: true,
            mensaje: "Publicación creada exitosamente.",
            publicacion
        };
    } catch (error: any) {
        console.error("Error al crear publicación:", error);
        return { error: "Ocurrió un error al procesar la publicación." };
    }
}

/**
 * Retira una publicación (borrado lógico para preservar integridad y auditoría).
 */
export async function retirarPublicacionAction(input: {
    publicacionId: number;
    motivo?: string;
}) {
    try {
        const usuario = await getUsuarioAutenticado();
        if (!usuario) {
            return { error: "No autorizado." };
        }

        const publicacion = await prisma.publicacion.findUnique({
            where: { id: input.publicacionId },
            include: { autorPerfil: true }
        });

        if (!publicacion) {
            return { error: "La publicación no existe." };
        }

        // Verificar titularidad (empresa dueña) o rol ADMIN
        const esAdmin = usuario.rol === "ADMIN";
        const esDueno = usuario.empresa && publicacion.empresaId === usuario.empresa.id;

        if (!esAdmin && !esDueno) {
            return { error: "No tienes permisos para retirar esta publicación." };
        }

        await prisma.publicacion.update({
            where: { id: input.publicacionId },
            data: {
                activa: false,
                retiradaAt: new Date(),
                motivoRetirada: input.motivo || (esAdmin ? "Retirada por administración" : "Retirada por el autor"),
            }
        });

        revalidatePath("/comunidad");
        revalidatePath(`/perfil-publico-empresa/${publicacion.empresaId}`);

        return {
            success: true,
            mensaje: "Publicación retirada correctamente."
        };
    } catch (error: any) {
        console.error("Error al retirar publicación:", error);
        return { error: "Ocurrió un error al retirar la publicación." };
    }
}

/**
 * Establece el estado de reacción (like) deseado (idempotente).
 */
export async function establecerReaccionAction(input: {
    publicacionId: number;
    meGusta: boolean;
}) {
    try {
        const usuario = await getUsuarioAutenticado();
        if (!usuario) {
            return { error: "Debes iniciar sesión para reaccionar a publicaciones." };
        }

        const resolved = await obtenerOCrearPerfilComunidad(usuario);
        if (!resolved) {
            return { error: "Perfil social no disponible." };
        }

        const miPerfilId = resolved.perfil.id;
        const { publicacionId, meGusta } = input;

        const publicacion = await prisma.publicacion.findUnique({
            where: { id: publicacionId }
        });

        if (!publicacion || !publicacion.activa || publicacion.ocultaPorModeracion) {
            return { error: "La publicación ya no está disponible." };
        }

        if (meGusta) {
            await prisma.reaccionPublicacion.upsert({
                where: {
                    publicacionId_perfilId: {
                        publicacionId,
                        perfilId: miPerfilId,
                    }
                },
                create: {
                    publicacionId,
                    perfilId: miPerfilId,
                },
                update: {}
            });
        } else {
            await prisma.reaccionPublicacion.deleteMany({
                where: {
                    publicacionId,
                    perfilId: miPerfilId,
                }
            });
        }

        const conteoLikes = await prisma.reaccionPublicacion.count({
            where: { publicacionId }
        });

        return {
            success: true,
            meGusta,
            conteoLikes,
        };
    } catch (error: any) {
        console.error("Error al reaccionar a publicación:", error);
        return { error: "Ocurrió un error al procesar tu reacción." };
    }
}

/**
 * Consulta el muro comunitario paginado por cursor aplicando la política común de lectura y exclusión de bloqueos.
 */
export async function obtenerMuroComunidadAction(input?: {
    filtro?: "TODO" | "SIGUIENDO" | "EMPRESAS";
    cursor?: number;
    limite?: number;
}) {
    try {
        const usuario = await getUsuarioAutenticado();
        const limite = input?.limite || 10;
        const filtro = input?.filtro || "TODO";

        let miPerfilId: number | null = null;
        let perfilesBloqueadosIds: number[] = [];
        let perfilesSeguidosIds: number[] = [];

        if (usuario) {
            const resolved = await obtenerOCrearPerfilComunidad(usuario);
            if (resolved) {
                miPerfilId = resolved.perfil.id;

                // Obtener IDs de perfiles con bloqueo bilateral
                const bloqueos = await prisma.bloqueo.findMany({
                    where: {
                        OR: [
                            { bloqueadorPerfilId: miPerfilId },
                            { bloqueadoPerfilId: miPerfilId },
                        ]
                    }
                });

                perfilesBloqueadosIds = bloqueos.map(b =>
                    b.bloqueadorPerfilId === miPerfilId ? b.bloqueadoPerfilId : b.bloqueadorPerfilId
                );

                if (filtro === "SIGUIENDO") {
                    const seguimientos = await prisma.seguimiento.findMany({
                        where: { seguidorPerfilId: miPerfilId },
                        select: { seguidoPerfilId: true }
                    });
                    perfilesSeguidosIds = seguimientos.map(s => s.seguidoPerfilId);
                }
            }
        }

        // Construir condiciones WHERE seguras
        const whereClause: any = {
            activa: true,
            ocultaPorModeracion: false,
        };

        // Exclusión de bloqueos
        if (perfilesBloqueadosIds.length > 0) {
            whereClause.autorPerfilId = { notIn: perfilesBloqueadosIds };
        }

        // Audiencia: si no está autenticado, solo publicaciones PUBLICA
        if (!usuario) {
            whereClause.audiencia = "PUBLICA";
        }

        // Aplicar filtro de pestaña
        if (filtro === "SIGUIENDO") {
            if (perfilesSeguidosIds.length === 0) {
                return { publicaciones: [], siguienteCursor: null };
            }
            whereClause.autorPerfilId = { in: perfilesSeguidosIds };
        }

        const publicaciones = await prisma.publicacion.findMany({
            where: whereClause,
            take: limite + 1,
            cursor: input?.cursor ? { id: input.cursor } : undefined,
            skip: input?.cursor ? 1 : 0,
            orderBy: { createdAt: "desc" },
            include: {
                empresa: {
                    select: {
                        id: true,
                        nombre_comercial: true,
                        logo_url: true,
                        estatus_verificacion: true,
                    }
                },
                autorPerfil: {
                    include: {
                        estudiante: {
                            select: {
                                id: true,
                                nombre: true,
                                apellidoPaterno: true,
                                foto_perfil_url: true,
                                carrera: { select: { nombre: true } }
                            }
                        }
                    }
                },
                vacante: {
                    select: {
                        id: true,
                        titulo: true,
                        modalidad: true,
                        tipo_contrato: true,
                        estatus: true,
                    }
                },
                experiencia: {
                    include: {
                        empresa: {
                            select: {
                                id: true,
                                nombre_comercial: true,
                                logo_url: true,
                                estatus_verificacion: true,
                            }
                        }
                    }
                },
                _count: {
                    select: {
                        reacciones: true,
                        comentarios: { where: { activo: true, ocultoPorModeracion: false } }
                    }
                },
                reacciones: miPerfilId ? {
                    where: { perfilId: miPerfilId },
                    select: { id: true }
                } : false
            }
        });

        let siguienteCursor: number | null = null;
        if (publicaciones.length > limite) {
            const nextItem = publicaciones.pop();
            siguienteCursor = nextItem ? nextItem.id : null;
        }

        const formatted = publicaciones.map(p => ({
            id: p.id,
            contenido: p.contenido,
            audiencia: p.audiencia,
            createdAt: p.createdAt,
            empresa: p.empresa,
            autorEstudiante: p.autorPerfil?.estudiante || null,
            vacante: p.vacante ? {
                id: p.vacante.id,
                titulo: p.vacante.titulo,
                modalidad: p.vacante.modalidad,
                tipo_contrato: p.vacante.tipo_contrato,
                estatus: p.vacante.estatus,
                disponible: p.vacante.estatus === "ABIERTA",
            } : null,
            conteoLikes: p._count.reacciones,
            conteoComentarios: p._count.comentarios || 0,
            dioLike: miPerfilId ? (Array.isArray(p.reacciones) && p.reacciones.length > 0) : false,
            esMio: miPerfilId ? p.autorPerfilId === miPerfilId : false,
        }));

        return {
            publicaciones: formatted,
            siguienteCursor
        };
    } catch (error: any) {
        console.error("Error al obtener muro comunitario:", error);
        return { error: "Ocurrió un error al cargar las publicaciones." };
    }
}
