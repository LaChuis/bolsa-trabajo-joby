"use server";
import { prisma } from "@/lib/prisma";
import { resolverEstudianteSesion, sincronizarHitoPerfilEstudiante, type ResultadoAccion } from "./_shared";

export async function agregarProyecto(data: { nombre: string; url_enlace?: string; puntos_clave: string[]; fechaInicio: string; fechaFin: string | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.proyecto.create({
            data: {
                estudianteId: ctx.estudiante.id,
                nombre: data.nombre,
                url_enlace: data.url_enlace || null,
                puntos_clave: data.puntos_clave,
                fechaInicio: new Date(data.fechaInicio + "T12:00:00Z"), // T12 evita desfases de día
                fechaFin: data.fechaFin ? new Date(data.fechaFin + "T12:00:00Z") : null,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error(error);
        return { error: "Error al guardar el proyecto" };
    }
}

export async function editarProyecto(id: number, data: { nombre: string; url_enlace?: string; puntos_clave: string[]; fechaInicio: string; fechaFin: string | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.proyecto.update({
            where: { id, estudianteId: ctx.estudiante.id }, // doble validación de seguridad
            data: {
                nombre: data.nombre,
                url_enlace: data.url_enlace || null,
                puntos_clave: data.puntos_clave,
                fechaInicio: new Date(data.fechaInicio + "T12:00:00Z"),
                fechaFin: data.fechaFin ? new Date(data.fechaFin + "T12:00:00Z") : null,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error(error);
        return { error: "Error al actualizar el proyecto" };
    }
}

export async function eliminarProyecto(proyectoId: number): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.proyecto.delete({
            where: { id: proyectoId, estudianteId: ctx.estudiante.id } // doble candado de seguridad
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al eliminar proyecto:", error);
        return { error: "No se pudo eliminar el proyecto" };
    }
}
