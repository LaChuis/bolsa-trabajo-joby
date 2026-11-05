"use server"

import { after } from "next/server"
import { revalidatePath, revalidateTag } from "next/cache"
import { getSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"
import { puedeAcceder, type AccionAdministrativa } from "@/lib/permisosAdmin"
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion"
import { desactivarCuenta, procesarCierresDesactivacion, reactivarCuenta } from "@/lib/cuentas/desactivacion"

// RN-CTA-11, RN-ADM-05 (DEC-011, DEC-045): la escuela desactiva o reactiva cuentas de estudiantes y
// empresas desde su panel.

async function adminConPermiso(accion: AccionAdministrativa): Promise<number> {
    const session = await getSession()
    if (!session) throw new ErrorProcesoSeleccion("No autorizado.")
    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, rol: true, admin: { select: { esSuperAdmin: true } } },
    })
    if (!usuario?.admin || !puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, accion)) {
        throw new ErrorProcesoSeleccion("No tienes permisos para esta acción administrativa.")
    }
    return usuario.id
}

function mensajeError(error: unknown, alternativa: string) {
    if (error instanceof ErrorProcesoSeleccion) return error.message
    console.error(alternativa, error)
    return alternativa
}

function revalidarPaneles() {
    revalidatePath("/admin/estudiantes", "layout")
    revalidatePath("/admin/empresas", "layout")
    // Las bandejas de chat guardan nombres unos segundos (RN-GEN-05)
    revalidateTag("chat-bandeja", "max")
    revalidateTag("chat-solicitudes", "max")
}

export async function desactivarCuentaAction(usuarioId: number, motivo: string) {
    try {
        const adminId = await adminConPermiso("admin.cuentas.desactivar")
        const { trabajosCierre } = await desactivarCuenta(adminId, Number(usuarioId), String(motivo ?? ""))
        // "De inmediato": los candidatos de una empresa reciben su respuesta en cuanto termina la desactivación
        if (trabajosCierre.length > 0) {
            after(() => procesarCierresDesactivacion(trabajosCierre).catch((error) => {
                console.error("[desactivar] No se pudieron terminar los cierres; la tarea diaria los retoma:", error)
            }))
        }
        revalidarPaneles()
        return { success: true as const }
    } catch (error) {
        return { error: mensajeError(error, "No se pudo desactivar la cuenta.") }
    }
}

export async function reactivarCuentaAdminAction(usuarioId: number, motivo: string) {
    try {
        const adminId = await adminConPermiso("admin.cuentas.reactivar")
        await reactivarCuenta(adminId, Number(usuarioId), String(motivo ?? ""))
        revalidarPaneles()
        return { success: true as const }
    } catch (error) {
        return { error: mensajeError(error, "No se pudo reactivar la cuenta.") }
    }
}
