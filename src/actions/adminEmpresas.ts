"use server"

import { getSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"
import { sendEmail } from "@/lib/mail"
import { revalidatePath } from "next/cache"
import { puedeAcceder, type AccionAdministrativa } from "@/lib/permisosAdmin"

type AdminConPermiso = {
    id: number;
    esSuperAdmin: boolean;
}

async function validateAdmin(accion?: AccionAdministrativa): Promise<AdminConPermiso> {
    const session = await getSession();
    if (!session) throw new Error("No autorizado.");

    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        select: {
            rol: true,
            admin: {
                select: {
                    id: true,
                    esSuperAdmin: true,
                },
            },
        },
    });

    if (!usuario || usuario.rol !== "ADMIN" || !usuario.admin) throw new Error("No eres administrador");

    if (accion && !puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, accion)) {
        throw new Error("No tienes permisos para esta acción administrativa.");
    }

    return usuario.admin;
}

// Helper interno para notificar sin bloquear la UI
async function triggerNotification(empresaId: number, subject: string, title: string, message: string, type: "SUCCESS" | "WARNING" | "DANGER" | "INFO") {
    try {
        const empresa = await prisma.empresa.findUnique({
            where: { id: empresaId },
            include: { usuario: true }
        });

        if (empresa?.usuario?.correo) {
            // Nota: No usamos await aquí para que sea "fire and forget" 
            // y no retrasar la respuesta al Administrador.
            sendEmail({
                to: empresa.usuario.correo,
                subject,
                title,
                message,
                type,
                buttonText: "Ir a mi Panel",
                buttonUrl: `${process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'))}/login`
            });
        }
    } catch (error) {
        console.error("Critical error triggering notification:", error);
    }
}

export async function aprobarEmpresa(empresaId: number) {
    try {
        await validateAdmin("admin.empresas.aprobar");

        const empresa = await prisma.empresa.findUnique({
            where: { id: empresaId },
            select: {
                estatus_verificacion: true,
                rfc: true,
                razon_social: true,
                estado: true,
                municipio: true,
                contactoAutorizado: true,
                constanciaFiscal: { select: { resultado: true } },
            },
        });

        if (!empresa) return { error: "Empresa no encontrada." };
        if (empresa.estatus_verificacion !== "PENDIENTE") {
            return { error: "Solo puedes aprobar un expediente enviado a revisión." };
        }
        if (!empresa.rfc || !empresa.razon_social || !empresa.estado || !empresa.municipio) {
            return { error: "Completa RFC, razón social y ubicación antes de aprobar." };
        }
        if (!empresa.contactoAutorizado) {
            return { error: "La persona de contacto debe confirmar su autorización para gestionar vacantes." };
        }
        if (empresa.constanciaFiscal?.resultado !== "VALIDADA") {
            return { error: "Antes de aprobar, revisa y valida la Constancia de Situación Fiscal." };
        }
        
        await prisma.empresa.update({
            where: { id: empresaId },
            data: {
                estatus_verificacion: "APROBADA",
                motivo_rechazo: null // limpiamos en caso de que venga de un rechazo previo
            }
        });

        // Opcional: Aquí se podría enviar email de Bienvenida a la empresa.
        triggerNotification(
            empresaId, 
            "¡Felicidades! Cuenta Aprobada en Joby", 
            "¡Tu empresa ha sido verificada!", 
            "Nos complace informarte que tu perfil ha sido aprobado por la administración. Ya puedes comenzar a publicar vacantes y conectar con el talento de la UT Chetumal.",
            "SUCCESS"
        );

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al aprobar empresa" };
    }
}

export async function revisarConstanciaFiscal(empresaId: number, coincide: boolean) {
    try {
        const admin = await validateAdmin("admin.empresas.csf.revisar");
        if (!Number.isInteger(empresaId) || empresaId < 1) return { error: "Empresa inválida." };
        if (typeof coincide !== "boolean") return { error: "Selecciona el resultado de la revisión." };

        const documento = await prisma.documentoVerificacionEmpresa.findUnique({
            where: { empresaId },
            select: {
                archivoBase64: true,
                resultado: true,
                empresa: { select: { estatus_verificacion: true } },
            },
        });

        if (!documento?.archivoBase64 || documento.resultado !== "PENDIENTE") {
            return { error: "No hay una constancia pendiente de revisión." };
        }
        if (documento.empresa.estatus_verificacion !== "PENDIENTE") {
            return { error: "Solo puedes revisar la constancia de un expediente enviado." };
        }

        await prisma.documentoVerificacionEmpresa.update({
            where: { empresaId },
            data: {
                archivoBase64: null,
                resultado: coincide ? "VALIDADA" : "CORRECCION_REQUERIDA",
                revisadaAt: new Date(),
                revisadaPorId: admin.id,
            },
        });

        revalidatePath(`/admin/empresas/${empresaId}`);
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "No se pudo registrar la revisión de la constancia." };
    }
}

export async function rechazarEmpresa(empresaId: number, motivo: string) {
    try {
        const admin = await validateAdmin("admin.empresas.rechazar");

        if (!motivo.trim()) return { error: "El motivo es obligatorio." };

        await prisma.empresa.update({
            where: { id: empresaId },
            data: {
                estatus_verificacion: "RECHAZADA",
                motivo_rechazo: motivo
            }
        });

        await prisma.documentoVerificacionEmpresa.updateMany({
            where: { empresaId, resultado: "PENDIENTE" },
            data: {
                archivoBase64: null,
                archivoSubidoAt: null,
                revisadaAt: null,
                revisadaPorId: null,
            },
        });

        // Lo guardamos en el historial del Ping-Pong
        await prisma.historialComunicacion.create({
            data: {
                empresaId,
                adminId: admin.id,
                asunto: "Cuenta Rechazada",
                mensaje: motivo,
                tipo: "RECHAZO"
            }
        });

        triggerNotification(
            empresaId, 
            "Actualización sobre tu cuenta - Joby", 
            "Cuenta no aprobada", 
            `Lamentamos informarte que tu solicitud de registro ha sido rechazada por el siguiente motivo:\n\n"${motivo}"\n\nSi consideras que esto es un error, por favor contacta a soporte técnico.`,
            "DANGER"
        );

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al rechazar empresa" };
    }
}

export async function solicitarCorreccion(empresaId: number, asunto: string, mensaje: string) {
    try {
        const admin = await validateAdmin("admin.empresas.revisar");

        if (!mensaje.trim()) return { error: "Debes escribir un mensaje de corrección." };

        await prisma.empresa.update({
            where: { id: empresaId },
            data: {
                estatus_verificacion: "REQUIERE_CAMBIOS",
                motivo_rechazo: mensaje, // Para mostrarlo rápido en la UI de empresa o en correos
            }
        });

        await prisma.documentoVerificacionEmpresa.updateMany({
            where: { empresaId, resultado: "PENDIENTE" },
            data: {
                archivoBase64: null,
                archivoSubidoAt: null,
                revisadaAt: null,
                revisadaPorId: null,
            },
        });

        await prisma.historialComunicacion.create({
            data: {
                empresaId,
                adminId: admin.id,
                asunto,
                mensaje,
                tipo: "CORRECCION_DATOS"
            }
        });

        // Simulación envío de Email
        triggerNotification(
            empresaId, 
            `Acción Requerida: ${asunto}`, 
            "Se requieren correcciones en tu perfil", 
            `El administrador ha revisado tu perfil y solicita realizar los siguientes cambios para poder aprobar tu cuenta:\n\n"${mensaje}"\n\nPor favor, ingresa a tu panel para realizar las correcciones solicitadas.`,
            "WARNING"
        );

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al solicitar corrección" };
    }
}

export async function enviarCambioDesdeAprobada(empresaId: number, mensaje: string) {
    try {
        const admin = await validateAdmin("admin.empresas.revisar");
        if (!mensaje.trim()) return { error: "El motivo es obligatorio para regresar a revisión." };

        const empresa = await prisma.empresa.findUnique({
            where: { id: empresaId },
            select: { estatus_verificacion: true },
        });
        if (!empresa) return { error: "Empresa no encontrada." };
        if (empresa.estatus_verificacion !== "APROBADA") {
            return { error: "Solo se pueden solicitar nuevos cambios a una empresa aprobada." };
        }

        await prisma.$transaction(async (tx) => {
            await tx.empresa.update({
                where: { id: empresaId },
                data: {
                    estatus_verificacion: "REQUIERE_CAMBIOS",
                    motivo_rechazo: mensaje,
                },
            });

            await tx.documentoVerificacionEmpresa.updateMany({
                where: { empresaId },
                data: {
                    archivoBase64: null,
                    archivoSubidoAt: null,
                    resultado: "PENDIENTE",
                    revisadaAt: null,
                    revisadaPorId: null,
                },
            });

            await tx.historialComunicacion.create({
                data: {
                    empresaId,
                    adminId: admin.id,
                    asunto: "Acción Requerida: Cambios en tu cuenta aprobada",
                    mensaje,
                    tipo: "CORRECCION_DATOS",
                },
            });
        });

        triggerNotification(
            empresaId,
            "Acción Requerida: Cambios en tu cuenta",
            "Necesitamos que actualices tu información",
            `Tu cuenta verificada debe pasar nuevamente por revisión. Por favor realiza los ajustes solicitados y vuelve a adjuntar la Constancia de Situación Fiscal.\n\n"${mensaje}"`,
            "WARNING"
        );

        revalidatePath("/admin/dashboard");
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al solicitar nuevos cambios." };
    }
}

export async function suspenderEmpresa(empresaId: number, motivo: string) {
    try {
        const admin = await validateAdmin("admin.empresas.suspender");

        if (!motivo.trim()) return { error: "El motivo de suspensión es obligatorio." };

        // 1. Damos de baja la empresa (Suspensión)
        await prisma.empresa.update({
            where: { id: empresaId },
            data: {
                estatus_verificacion: "SUSPENDIDA",
                motivo_rechazo: motivo
            }
        });

        await prisma.documentoVerificacionEmpresa.updateMany({
            where: { empresaId, resultado: "PENDIENTE" },
            data: {
                archivoBase64: null,
                archivoSubidoAt: null,
                revisadaAt: null,
                revisadaPorId: null,
            },
        });

        // 2. Apagamos todas sus vacantes automáticamente
        await prisma.vacante.updateMany({
            where: { empresaId },
            data: { estatus: "PAUSADA" }
        });

        // 3. Registramos la suspensión
        await prisma.historialComunicacion.create({
            data: {
                empresaId,
                adminId: admin.id,
                asunto: "AVISO IMPORTANTE: Cuenta Suspendida",
                mensaje: motivo,
                tipo: "SUSPENSION"
            }
        });

        triggerNotification(
            empresaId, 
            "AVISO IMPORTANTE: Cuenta Suspendida", 
            "Tu cuenta ha sido suspendida", 
            `Te informamos que tu cuenta y todas tus vacantes activas han sido suspendidas por el siguiente motivo:\n\n"${motivo}"\n\nEsta acción es inmediata. Si deseas apelar esta decisión, por favor comunícate con la coordinación de vinculación de la UTCH.`,
            "DANGER"
        );

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al suspender empresa" };
    }
}

export async function reactivarEmpresa(empresaId: number, motivo: string) {
    try {
        const admin = await validateAdmin("admin.empresas.reactivar");
        if (!motivo.trim()) return { error: "El motivo de reactivación es obligatorio." };

        const empresa = await prisma.empresa.findUnique({
            where: { id: empresaId },
            select: { estatus_verificacion: true },
        });
        if (!empresa) return { error: "Empresa no encontrada." };
        if (empresa.estatus_verificacion !== "RECHAZADA" && empresa.estatus_verificacion !== "SUSPENDIDA") {
            return { error: "Solo se pueden reactivar empresas rechazadas o suspendidas." };
        }

        await prisma.$transaction(async (tx) => {
            await tx.empresa.update({
                where: { id: empresaId },
                data: {
                    estatus_verificacion: "PENDIENTE",
                    motivo_rechazo: null,
                },
            });

            await tx.documentoVerificacionEmpresa.updateMany({
                where: { empresaId },
                data: {
                    archivoBase64: null,
                    archivoSubidoAt: null,
                    resultado: "PENDIENTE",
                    revisadaAt: null,
                    revisadaPorId: null,
                },
            });

            await tx.historialComunicacion.create({
                data: {
                    empresaId,
                    adminId: admin.id,
                    asunto: "Reactivación de Proceso",
                    mensaje: motivo,
                    tipo: "AVISO_GENERAL",
                },
            });
        });

        triggerNotification(
            empresaId,
            "Has sido reactivada en Joby",
            "Volvamos a revisar tu empresa",
            `${motivo}\n\nTu expediente pasó otra vez a revisión. Vuelve a adjuntar tu Constancia de Situación Fiscal cuando esté lista.`,
            "INFO"
        );

        revalidatePath("/admin/dashboard");
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: error instanceof Error ? error.message : "Error al reactivar empresa" };
    }
}
