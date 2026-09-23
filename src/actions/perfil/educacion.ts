"use server";
import { prisma } from "@/lib/prisma";
import { resolverEstudianteSesion, sincronizarHitoPerfilEstudiante, type ResultadoAccion } from "./_shared";

export async function agregarEducacion(data: { titulo: string; institucion: string; año: number | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.educacionExtra.create({
            data: {
                estudianteId: ctx.estudiante.id,
                titulo: data.titulo,
                institucion: data.institucion,
                año: data.año,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al guardar la educación:", error);
        return { error: "Error al guardar la educación" };
    }
}

export async function editarEducacion(id: number, data: { titulo: string; institucion: string; año: number | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.educacionExtra.update({
            where: { id, estudianteId: ctx.estudiante.id },
            data: {
                titulo: data.titulo,
                institucion: data.institucion,
                año: data.año,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al actualizar la educación:", error);
        return { error: "Error al actualizar la educación" };
    }
}

export async function eliminarEducacion(educacionId: number): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.educacionExtra.delete({
            where: { id: educacionId, estudianteId: ctx.estudiante.id }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al eliminar educación:", error);
        return { error: "No se pudo eliminar la educación" };
    }
}
