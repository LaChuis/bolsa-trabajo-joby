"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { crearIntencionPostular, leerIntencionPostular } from "@/lib/intentPostulacion";
import { encodeId } from "@/lib/hash";
import { prisma } from "@/lib/prisma";
import { fechaLimiteVigente } from "@/lib/fechasChetumal";

const inputSchema = z.object({
    vacanteId: z.number().int().positive(),
    redirect: z.string().min(1).max(512),
    regresarAlCompletar: z.boolean().optional(),
});

/**
 * Guarda la vacante para volver a ella después de entrar o registrarse (RN-CTA-16). Con
 * `regresarAlCompletar`, el estudiante va a completar su perfil y Joby lo regresa al terminar.
 */
export async function iniciarIntencionPostularAction(input: {
    vacanteId: number;
    redirect: string;
    regresarAlCompletar?: boolean;
}) {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
        return { error: "Solicitud inválida." };
    }

    const vacante = await prisma.vacante.findUnique({
        where: { id: parsed.data.vacanteId },
        select: {
            id: true,
            empresaId: true,
            estatus: true,
            fecha_limite: true,
            empresa: { select: { estatus_verificacion: true } },
        },
    });
    if (!vacante) {
        return { error: "La vacante ya no está disponible." };
    }
    if (vacante.estatus !== "ABIERTA" || vacante.empresa.estatus_verificacion !== "APROBADA") {
        return { error: "Esta vacante no está abierta para postulaciones." };
    }
    // RN-VAC-04: hasta las 23:59:59 de la fecha límite, hora de Chetumal.
    if (!fechaLimiteVigente(vacante.fecha_limite)) {
        return { error: "La vacante ya cerró." };
    }

    const hashVacante = encodeId(vacante.id);
    await crearIntencionPostular({
        vacanteId: vacante.id,
        redirect: `/perfil-publico-empresa/${encodeId(vacante.empresaId)}?vacante=${hashVacante}`,
        regresarAlCompletar: parsed.data.regresarAlCompletar,
    });

    revalidatePath("/");
    return { success: true, vacanteId: vacante.id };
}

/**
 * RN-CTA-16: marca (o quita) que Joby regresa al estudiante a la vacante guardada en cuanto su perfil
 * tenga lo necesario. Lo usa el aviso del perfil; sin vacante guardada no hace nada.
 */
export async function fijarRegresoAVacanteAction(regresarAlCompletar: boolean) {
    const intencion = await leerIntencionPostular();
    if (!intencion) return { success: false as const };
    if (intencion.regresarAlCompletar !== regresarAlCompletar) {
        await crearIntencionPostular({ ...intencion, regresarAlCompletar });
    }
    return { success: true as const, destino: intencion.redirect };
}
