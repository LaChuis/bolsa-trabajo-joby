"use server";

import { logger } from "@/lib/logger";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerOCrearPerfilComunidad } from "./helpers";
import { PERFIL_VISIBLE } from "@/lib/cuentas/visibilidad";
import { estaEncendido, MENSAJE_FUNCION_APAGADA } from "@/lib/interruptores";

// RN-GEN-03 (PM, 2026-11-20): lo público del estudiante lo decide solo «Compartir mi Perfil»; Configuración ya no tiene
// «Visibilidad Pública en Internet» y `mostrarEnInternet` deja de escribirse.
const actualizarPerfilSchema = z.object({
    presenciaSocialActiva: z.boolean(),
    permitirPropuestas: z.boolean(),
    biografiaCorta: z.string().max(280).optional().nullable(),
});

export async function obtenerMiPerfilComunidadAction() {
    if (!estaEncendido("comunidad")) return { error: MENSAJE_FUNCION_APAGADA };
    try {
        const usuario = await getUsuarioAutenticado();
        if (!usuario) {
            return { error: "No autorizado. Sesión inválida o cuenta inactiva." };
        }

        const resolved = await obtenerOCrearPerfilComunidad(usuario);
        if (!resolved) {
            return { error: "Tu cuenta no tiene asignado un perfil de estudiante o empresa." };
        }

        const { perfil, tipo } = resolved;

        // RN-GEN-05: solo cuentan las cuentas que se muestran.
        const conteoSeguidores = await prisma.seguimiento.count({
            where: { seguidoPerfilId: perfil.id, seguidor: PERFIL_VISIBLE }
        });

        const conteoSeguidos = await prisma.seguimiento.count({
            where: { seguidorPerfilId: perfil.id, seguido: PERFIL_VISIBLE }
        });

        return {
            success: true,
            perfil: {
                id: perfil.id,
                tipo,
                presenciaSocialActiva: perfil.presenciaSocialActiva,
                permitirPropuestas: perfil.permitirPropuestas,
                biografiaCorta: perfil.biografiaCorta,
                conteoSeguidores,
                conteoSeguidos,
            }
        };
    } catch (error: any) {
        logger.error("Error al obtener perfil de comunidad:", error);
        return { error: "Error al cargar la información de comunidad." };
    }
}

export async function actualizarConfiguracionComunidadAction(formData: FormData | {
    presenciaSocialActiva: boolean;
    permitirPropuestas: boolean;
    biografiaCorta?: string | null;
}) {
    if (!estaEncendido("comunidad")) return { error: MENSAJE_FUNCION_APAGADA };
    try {
        const usuario = await getUsuarioAutenticado();
        if (!usuario) {
            return { error: "No autorizado. Sesión inválida o cuenta inactiva." };
        }

        const resolved = await obtenerOCrearPerfilComunidad(usuario);
        if (!resolved) {
            return { error: "Tu cuenta no tiene asignado un perfil de estudiante o empresa." };
        }

        const dataToValidate = formData instanceof FormData ? {
            presenciaSocialActiva: formData.get("presenciaSocialActiva") === "true",
            permitirPropuestas: formData.get("permitirPropuestas") === "true",
            biografiaCorta: formData.get("biografiaCorta")?.toString() || null,
        } : formData;

        const parsed = actualizarPerfilSchema.safeParse(dataToValidate);
        if (!parsed.success) {
            return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
        }

        const perfilActualizado = await prisma.perfilComunidad.update({
            where: { id: resolved.perfil.id },
            data: {
                presenciaSocialActiva: parsed.data.presenciaSocialActiva,
                permitirPropuestas: parsed.data.permitirPropuestas,
                biografiaCorta: parsed.data.biografiaCorta?.trim() || null,
            }
        });

        revalidatePath("/perfil");
        revalidatePath("/comunidad");

        return {
            success: true,
            mensaje: "Preferencias de comunidad actualizadas correctamente.",
            perfil: perfilActualizado
        };
    } catch (error: any) {
        logger.error("Error al actualizar perfil de comunidad:", error);
        return { error: "Ocurrió un error al guardar las preferencias." };
    }
}



