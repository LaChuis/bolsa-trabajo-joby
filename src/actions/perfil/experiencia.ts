"use server";
import { prisma } from "@/lib/prisma";
import { resolverEstudianteSesion, sincronizarHitoPerfilEstudiante, type ResultadoAccion } from "./_shared";

export async function agregarExperiencia(data: { puesto: string; empresa: string; logros: string[]; fechaInicio: string; fechaFin: string | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.experiencia.create({
            data: {
                estudianteId: ctx.estudiante.id,
                puesto: data.puesto,
                empresa: data.empresa,
                logros: data.logros,
                fechaInicio: new Date(data.fechaInicio + "T12:00:00Z"),
                fechaFin: data.fechaFin ? new Date(data.fechaFin + "T12:00:00Z") : null,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error("Error al guardar la experiencia:", error);
        return { error: "Error al guardar la experiencia" };
    }
}

export async function editarExperiencia(id: number, data: { puesto: string; empresa: string; logros: string[]; fechaInicio: string; fechaFin: string | null }): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.experiencia.update({
            where: { id, estudianteId: ctx.estudiante.id },
            data: {
                puesto: data.puesto,
                empresa: data.empresa,
                logros: data.logros,
                fechaInicio: new Date(data.fechaInicio + "T12:00:00Z"),
                fechaFin: data.fechaFin ? new Date(data.fechaFin + "T12:00:00Z") : null,
            }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error(error);
        return { error: "Error al actualizar la experiencia" };
    }
}

export async function eliminarExperiencia(experienciaId: number): Promise<ResultadoAccion> {
    const ctx = await resolverEstudianteSesion();
    if ("error" in ctx) return ctx;

    try {
        await prisma.experiencia.delete({
            where: { id: experienciaId, estudianteId: ctx.estudiante.id }
        });
        await sincronizarHitoPerfilEstudiante(ctx.userId);
        return { success: true };
    } catch (error) {
        console.error(error);
        return { error: "No se pudo eliminar la experiencia" };
    }
}
