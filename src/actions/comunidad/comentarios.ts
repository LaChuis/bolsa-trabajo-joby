"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerOCrearPerfilComunidad, existeBloqueoBilateral } from "@/actions/comunidad/helpers";
import { revalidatePath } from "next/cache";

/**
 * Publica un nuevo comentario en una publicación de la comunidad.
 */
export async function crearComentarioAction(input: { publicacionId: number; contenido: string }) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario) {
        return { success: false, error: "Inicia sesión para comentar en la comunidad." };
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!perfilInfo) {
        return { success: false, error: "No se pudo identificar su perfil." };
    }

    const limpio = (input.contenido || "").trim();
    if (limpio.length === 0) {
        return { success: false, error: "El comentario no puede estar vacío." };
    }

    if (limpio.length > 500) {
        return { success: false, error: "El comentario no puede superar los 500 caracteres." };
    }

    // Verificar publicación
    const pub = await prisma.publicacion.findUnique({
        where: { id: input.publicacionId },
        select: {
            id: true,
            autorPerfilId: true,
            activa: true,
            ocultaPorModeracion: true
        }
    });

    if (!pub || !pub.activa || pub.ocultaPorModeracion) {
        return { success: false, error: "La publicación no está disponible para interactuar." };
    }

    // Verificar que no haya bloqueo bilateral con el autor de la publicación
    const bloqueado = await existeBloqueoBilateral(perfilInfo.perfil.id, pub.autorPerfilId);
    if (bloqueado) {
        return { success: false, error: "No es posible comentar debido a restricciones de privacidad." };
    }

    const comentario = await prisma.comentarioPublicacion.create({
        data: {
            publicacionId: pub.id,
            autorPerfilId: perfilInfo.perfil.id,
            autorUsuarioId: usuario.id,
            contenido: limpio,
            activo: true
        },
        include: {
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
                    },
                    empresa: {
                        select: {
                            id: true,
                            nombre_comercial: true,
                            logo_url: true
                        }
                    }
                }
            }
        }
    });

    revalidatePath("/comunidad");
    revalidatePath("/empresa/comunidad");

    return {
        success: true,
        comentario
    };
}

/**
 * Elimina un comentario (el autor del comentario o el autor de la publicación pueden hacerlo).
 */
export async function eliminarComentarioAction(input: { comentarioId: number }) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario) {
        return { success: false, error: "No autorizado." };
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!perfilInfo) {
        return { success: false, error: "Perfil no encontrado." };
    }

    const comentario = await prisma.comentarioPublicacion.findUnique({
        where: { id: input.comentarioId },
        include: { publicacion: true }
    });

    if (!comentario) {
        return { success: false, error: "El comentario no existe." };
    }

    const esAutorComentario = comentario.autorPerfilId === perfilInfo.perfil.id;
    const esAutorPublicacion = comentario.publicacion.autorPerfilId === perfilInfo.perfil.id;

    if (!esAutorComentario && !esAutorPublicacion) {
        return { success: false, error: "No tienes permiso para eliminar este comentario." };
    }

    await prisma.comentarioPublicacion.update({
        where: { id: comentario.id },
        data: { activo: false }
    });

    revalidatePath("/comunidad");
    revalidatePath("/empresa/comunidad");

    return { success: true, mensaje: "Comentario eliminado." };
}

/**
 * Consulta los comentarios activos de una publicación ordenados cronológicamente.
 */
export async function obtenerComentariosPublicacionAction(input: { publicacionId: number }) {
    const comentarios = await prisma.comentarioPublicacion.findMany({
        where: {
            publicacionId: input.publicacionId,
            activo: true,
            ocultoPorModeracion: false
        },
        include: {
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
                    },
                    empresa: {
                        select: {
                            id: true,
                            nombre_comercial: true,
                            logo_url: true
                        }
                    }
                }
            }
        },
        orderBy: { createdAt: "asc" }
    });

    return comentarios;
}
