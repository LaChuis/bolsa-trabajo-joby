"use server"

import { revalidatePath } from "next/cache"
import { RolUsuario } from "@prisma/client"
import { getUsuarioAutenticado } from "@/lib/auth/requireUser"
import { createSession } from "@/lib/session"
import { logger } from "@/lib/logger"
import {
    cancelarCambioCorreo, confirmarCambioCorreo, reenviarCodigoCambio, solicitarCambioCorreo,
} from "@/lib/empresas/cambioCorreo"

// RN-EMP-16 (DEC-018): la empresa cambia el correo de su cuenta desde «Cuenta». La regla vive en
// `src/lib/empresas/cambioCorreo.ts`; aquí van la sesión, la cookie y la revalidación.

type Resultado = { success: true; message: string } | { error: string; tiempoRestante?: number }

const NO_AUTORIZADO = { error: "No autorizado" } as const
const ERROR_INESPERADO = "No se pudo completar el cambio. Intenta de nuevo."

async function usuarioEmpresa() {
    const usuario = await getUsuarioAutenticado({ rolesPermitidos: [RolUsuario.EMPRESA], incluirDetalles: false })
    return usuario?.empresa ? usuario : null
}

function registrarFallo(accion: string, error: unknown) {
    logger.error(`No se pudo ${accion}`, { error: error instanceof Error ? error.message : String(error) })
}

export async function solicitarCambioCorreoAction(datos: unknown): Promise<Resultado> {
    try {
        const usuario = await usuarioEmpresa()
        if (!usuario) return NO_AUTORIZADO
        const resultado = await solicitarCambioCorreo(usuario.id, datos)
        if (!resultado.ok) return { error: resultado.error, tiempoRestante: resultado.tiempoRestante }
        revalidatePath("/empresa/cuenta")
        return { success: true, message: `Te enviamos un código a ${resultado.correoNuevo}.` }
    } catch (error) {
        registrarFallo("pedir el código del cambio de correo", error)
        return { error: ERROR_INESPERADO }
    }
}

export async function reenviarCodigoCambioAction(): Promise<Resultado> {
    try {
        const usuario = await usuarioEmpresa()
        if (!usuario) return NO_AUTORIZADO
        const resultado = await reenviarCodigoCambio(usuario.id)
        if (!resultado.ok) return { error: resultado.error, tiempoRestante: resultado.tiempoRestante }
        revalidatePath("/empresa/cuenta")
        return { success: true, message: `Te enviamos un código nuevo a ${resultado.correoNuevo}.` }
    } catch (error) {
        registrarFallo("reenviar el código del cambio de correo", error)
        return { error: ERROR_INESPERADO }
    }
}

export async function cancelarCambioCorreoAction(): Promise<Resultado> {
    try {
        const usuario = await usuarioEmpresa()
        if (!usuario) return NO_AUTORIZADO
        await cancelarCambioCorreo(usuario.id)
        revalidatePath("/empresa/cuenta")
        return { success: true, message: "Cancelaste el cambio de correo." }
    } catch (error) {
        registrarFallo("cancelar el cambio de correo", error)
        return { error: ERROR_INESPERADO }
    }
}

export async function confirmarCambioCorreoAction(datos: unknown): Promise<Resultado> {
    try {
        const usuario = await usuarioEmpresa()
        if (!usuario) return NO_AUTORIZADO
        const resultado = await confirmarCambioCorreo(usuario.id, datos)
        if (!resultado.ok) return { error: resultado.error }
        // Las demás sesiones se cerraron; esta sigue abierta con la versión nueva (RN-CTA-17)
        await createSession(usuario.id, resultado.sesionVersion)
        revalidatePath("/empresa", "layout")
        return { success: true, message: `Listo: tu cuenta ahora usa ${resultado.correoNuevo}. Avisamos al correo anterior.` }
    } catch (error) {
        registrarFallo("confirmar el cambio de correo", error)
        return { error: ERROR_INESPERADO }
    }
}
