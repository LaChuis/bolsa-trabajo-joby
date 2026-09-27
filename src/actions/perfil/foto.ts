"use server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { guardarArchivo, eliminarArchivo } from "@/lib/uploadService";
import { validarImagenSegura } from "@/lib/fileSecurity";
import { sincronizarHitoPerfilEstudiante } from "./_shared";

// Nota: no usan resolverEstudianteSesion porque actualizarFotoPerfil valida el
// archivo antes de tocar la BD; se conserva ese orden para no cambiar comportamiento.

export async function actualizarFotoPerfil(formData: FormData) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const archivo = formData.get("foto") as File;
    const validacion = await validarImagenSegura(archivo, 2 * 1024 * 1024);
    if (!validacion.valido) return { error: validacion.error };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { estudiante: true } });
        if (!usuario?.estudiante) return { error: "Estudiante no encontrado" };

        // 1. Eliminamos físico de la foto vieja si existía
        if (usuario.estudiante.foto_perfil_url) {
            await eliminarArchivo(usuario.estudiante.foto_perfil_url);
        }

        // 2. Guardamos la imagen con el servicio de uploads verificado
        const urlFoto = await guardarArchivo(
            archivo,
            "avatars",
            `avatar-${usuario.estudiante.id}`,
            validacion.mimeType,
            validacion.buffer
        );

        // 3. Actualizamos la base de datos
        await prisma.estudiante.update({
            where: { id: usuario.estudiante.id },
            data: { foto_perfil_url: urlFoto }
        });

        await sincronizarHitoPerfilEstudiante(session.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al actualizar foto:", error);
        return { error: "Error interno al guardar la foto" };
    }
}

export async function eliminarFotoPerfil() {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { estudiante: true } });
        if (!usuario?.estudiante) return { error: "Estudiante no encontrado" };

        // Eliminamos el archivo físico del servidor
        if (usuario.estudiante.foto_perfil_url) {
            await eliminarArchivo(usuario.estudiante.foto_perfil_url);
        }

        await prisma.estudiante.update({
            where: { id: usuario.estudiante.id },
            data: { foto_perfil_url: null }
        });

        await sincronizarHitoPerfilEstudiante(session.userId);
        return { success: true };
    } catch (error) {
        return { error: "No se pudo eliminar la foto" };
    }
}
