// Helpers internos compartidos por las acciones de perfil. NO lleva "use server":
// son utilidades de servidor que consumen los módulos de acciones, no endpoints.
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { marcarPerfilCompletoSiAplica, revalidateDashboardEstudiante } from "@/lib/syncPerfilEstudiante";
import type { Estudiante } from "@prisma/client";

/**
 * Resultado estándar de una acción de perfil. Las propiedades opcionales `?: undefined`
 * replican el tipo que infería el monolito, para que los llamadores puedan leer
 * `res.error` / `res.success` sin discriminar (comportamiento preservado).
 */
export type ResultadoAccion = { success: true; error?: undefined } | { error: string; success?: undefined };

/** Marca el perfil como completo si aplica y revalida las rutas del estudiante. */
export async function sincronizarHitoPerfilEstudiante(usuarioId: number): Promise<boolean> {
    const usuario = await prisma.user.findUnique({
        where: { id: usuarioId },
        include: { estudiante: true },
    });
    if (!usuario?.estudiante) return false;

    const recienCompletado = await marcarPerfilCompletoSiAplica(usuario.estudiante.id);
    revalidateDashboardEstudiante();
    revalidatePath("/perfil");
    revalidatePath("/perfil/editar/paso-1");
    revalidatePath("/perfil/editar/paso-2");
    revalidatePath("/perfil/editar/paso-3");
    return recienCompletado;
}

/**
 * Resuelve el estudiante de la sesión actual, o el error a devolver al cliente.
 * Centraliza el guard repetido getSession() + búsqueda del estudiante.
 */
export async function resolverEstudianteSesion(): Promise<
    { userId: number; estudiante: Estudiante } | { error: string }
> {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        include: { estudiante: true },
    });
    if (!usuario?.estudiante) return { error: "Estudiante no encontrado" };

    return { userId: session.userId, estudiante: usuario.estudiante };
}
