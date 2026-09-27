"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";

const MAX_LONGITUD = 1500;

const consultaSchema = z.object({
    nombre: z.string().trim().min(2, "Indica tu nombre.").max(120),
    correo: z.string().trim().email("Ingresa un correo válido.").max(160),
    tipoPersona: z.enum(["ESTUDIANTE", "EMPRESA", "ADMINISTRATIVO", "OTRO"]),
    mensaje: z.string().trim().min(10, "Cuéntanos brevemente tu consulta.").max(MAX_LONGITUD),
}).refine(
    (data) => ["ESTUDIANTE", "EMPRESA", "ADMINISTRATIVO", "OTRO"].includes(data.tipoPersona),
    { message: "Selecciona un perfil.", path: ["tipoPersona"] },
);

export type ResultadoConsulta = {
    ok: boolean;
    error?: string;
};

export async function enviarConsultaSoporteAction(input: {
    nombre: string;
    correo: string;
    tipoPersona: "ESTUDIANTE" | "EMPRESA" | "ADMINISTRATIVO" | "OTRO";
    mensaje: string;
}): Promise<ResultadoConsulta> {
    const parsed = consultaSchema.safeParse(input);
    if (!parsed.success) {
        return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
    }

    try {
        const admins = await prisma.admin.findMany({
            select: { usuarioId: true },
        });

        if (admins.length === 0) {
            return {
                ok: false,
                error: "No hay administradores configurados para recibir consultas. Contacta a Vinculación.",
            };
        }

        const titulo = `Consulta de soporte (${parsed.data.tipoPersona})`;
        const cuerpo = `Nombre: ${parsed.data.nombre}\nCorreo: ${parsed.data.correo}\nPerfil: ${parsed.data.tipoPersona}\n\n${parsed.data.mensaje}`;

        await prisma.$transaction(
            admins.map((admin) =>
                prisma.notificacion.create({
                    data: {
                        usuarioId: admin.usuarioId,
                        titulo,
                        mensaje: cuerpo,
                        enlace: "mailto:" + parsed.data.correo,
                        tipo: "GENERAL",
                    },
                }),
            ),
        );

        return { ok: true };
    } catch (error) {
        console.error("Error registrando consulta de soporte:", error);
        return { ok: false, error: "No pudimos registrar tu consulta. Intenta de nuevo." };
    }
}

