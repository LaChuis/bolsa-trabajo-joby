"use server";

import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { marcarPerfilCompletoSiAplica, revalidateDashboardEstudiante } from "@/lib/syncPerfilEstudiante";
import { validarPdfSeguro } from "@/lib/fileSecurity";
import fs from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "cvs");

export async function uploadCVAction(formData: FormData) {
    try {
        const session = await getSession();
        if (!session) return { error: "No autorizado" };

        const estudiante = await prisma.estudiante.findUnique({
            where: { usuarioId: session.userId },
        });

        if (!estudiante) return { error: "Estudiante no encontrado" };

        const file = formData.get("cv") as File | null;
        const validacion = await validarPdfSeguro(file, 5 * 1024 * 1024);
        if (!validacion.valido || !validacion.buffer) {
            return { error: validacion.error || "Archivo PDF inválido" };
        }

        if (!fs.existsSync(UPLOAD_DIR)) {
            fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        }

        // Si ya hay un cv viejo, borrarlo (fs omitido en vercel)

        const base64String = validacion.buffer.toString('base64');
        const fileUrl = `data:application/pdf;base64,${base64String}`;

        await prisma.estudiante.update({
            where: { id: estudiante.id },
            data: { cv_url: fileUrl },
        });

        revalidatePath("/perfil");
        revalidatePath("/perfil/editar/paso-3");
        await marcarPerfilCompletoSiAplica(estudiante.id);
        revalidateDashboardEstudiante();

        return { success: true, url: fileUrl };
    } catch (error) {
        console.error("Error al subir CV:", error);
        return { error: "Ocurrió un error al guardar el archivo" };
    }
}

export async function deleteCVAction() {
    try {
        const session = await getSession();
        if (!session) return { error: "No autorizado" };

        const estudiante = await prisma.estudiante.findUnique({
            where: { usuarioId: session.userId },
        });

        if (!estudiante) return { error: "Estudiante no encontrado" };

        if (!estudiante.cv_url) {
            return { error: "El estudiante no tiene un CV registrado" };
        }

        // Borrar CV fisico (omitido en vercel)

        await prisma.estudiante.update({
            where: { id: estudiante.id },
            data: { cv_url: null },
        });

        revalidatePath("/perfil");
        revalidatePath("/perfil/editar/paso-3");
        await marcarPerfilCompletoSiAplica(estudiante.id);
        revalidateDashboardEstudiante();

        return { success: true };
    } catch (error) {
        console.error("Error al eliminar CV:", error);
        return { error: "Ocurrió un error al eliminar el archivo" };
    }
}
