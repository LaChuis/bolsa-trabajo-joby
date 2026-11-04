"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { crearIntencionPostular } from "@/lib/intentPostulacion";
import { encodeId } from "@/lib/hash";
import { prisma } from "@/lib/prisma";
import { fechaLimiteVigente } from "@/lib/fechasChetumal";

const inputSchema = z.object({
    vacanteId: z.number().int().positive(),
    redirect: z.string().min(1).max(512),
});

export async function iniciarIntencionPostularAction(input: {
    vacanteId: number;
    redirect: string;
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
    });

    revalidatePath("/");
    return { success: true, vacanteId: vacante.id };
}
