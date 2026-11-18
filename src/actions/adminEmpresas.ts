"use server"

import { getSession } from "@/lib/session"
import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"
import { puedeAcceder, type AccionAdministrativa } from "@/lib/permisosAdmin"
import type { Empresa, Prisma } from "@prisma/client"
import { bloquearCuentaActor, ejecutarTransaccionSeleccion, ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion"
import { esTransicionValida } from "@/lib/transicionesEmpresa"
import { ACTOR_ADMIN, OBJETIVO_EMPRESA } from "@/lib/cuentas/bitacora"
import { ACCION_CSF_REVISADA } from "@/lib/empresas/accionesBitacora"

type AdminConPermiso = {
    id: number;
    esSuperAdmin: boolean;
}

async function conEmpresaAdmin<T>(empresaId: number, accion: AccionAdministrativa, operacion: (tx: Prisma.TransactionClient, admin: AdminConPermiso, empresa: Empresa) => Promise<T>) {
    const session = await getSession();
    if (!session) throw new ErrorProcesoSeleccion("No autorizado.");
    return ejecutarTransaccionSeleccion(async (tx) => {
        const usuario = await bloquearCuentaActor(tx, { usuarioId: session.userId, rol: "ADMIN", exigirVerificado: false });
        if (!usuario.admin || !puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, accion)) {
            throw new ErrorProcesoSeleccion("No tienes permisos para esta acción administrativa.");
        }
        await tx.$queryRaw`SELECT id FROM "Empresa" WHERE id = ${empresaId} FOR UPDATE`;
        const empresa = await tx.empresa.findUnique({ where: { id: empresaId } });
        if (!empresa) throw new ErrorProcesoSeleccion("Empresa no encontrada.");
        return operacion(tx, usuario.admin, empresa);
    });
}

async function actualizarEmpresa(tx: Prisma.TransactionClient, empresa: Empresa, data: Prisma.EmpresaUpdateManyMutationInput) {
    if (typeof data.estatus_verificacion === "string" &&
        !esTransicionValida(empresa.estatus_verificacion, data.estatus_verificacion, "ADMIN")) {
        throw new ErrorProcesoSeleccion("No puedes realizar esta transición desde el estado actual de la empresa.");
    }
    const resultado = await tx.empresa.updateMany({ where: {
        id: empresa.id, updatedAt: empresa.updatedAt, estatus_verificacion: empresa.estatus_verificacion,
    }, data });
    if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La empresa cambió. Recarga la página e intenta de nuevo.");
}

function mensajeError(error: unknown, alternativa: string) {
    return error instanceof ErrorProcesoSeleccion ? error.message : alternativa;
}

async function encolarNotificacionEmpresa(tx: Prisma.TransactionClient, empresa: Empresa, notificacion: {
    asunto: string;
    titulo: string;
    mensaje: string;
    tipoColor: "SUCCESS" | "WARNING" | "DANGER" | "INFO";
}) {
    const usuario = await tx.user.findUnique({ where: { id: empresa.usuarioId }, select: { correo: true } });
    if (!usuario?.correo) throw new ErrorProcesoSeleccion("No se encontró el correo de la empresa para registrar la notificación.");
    await tx.outboxEvento.create({
        data: {
            ...notificacion,
            tipo: "ESTATUS_EMPRESA",
            postulacionId: null,
            destinatarioEmail: usuario.correo,
            enlaceTexto: "Ir a mi Panel",
            enlace: `${process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'))}/login`,
            // Solo se persiste al confirmar: los reintentos de la transaccion descartan la clave anterior.
            claveDeduplicacion: `estatus-empresa:${empresa.id}:${randomUUID()}`,
            notBefore: new Date(),
            estado: "PENDIENTE",
        },
    });
}

export async function aprobarEmpresa(empresaId: number) {
    try {
        await conEmpresaAdmin(empresaId, "admin.empresas.aprobar", async (tx, _admin, original) => {
            const empresa = await tx.empresa.findUnique({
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

            if (!empresa) throw new ErrorProcesoSeleccion("Empresa no encontrada.");
            if (empresa.estatus_verificacion !== "PENDIENTE") {
                throw new ErrorProcesoSeleccion("Solo puedes aprobar un expediente enviado a revisión.");
            }
            if (!empresa.rfc || !empresa.razon_social || !empresa.estado || !empresa.municipio) {
                throw new ErrorProcesoSeleccion("Completa RFC, razón social y ubicación antes de aprobar.");
            }
            if (!empresa.contactoAutorizado) {
                throw new ErrorProcesoSeleccion("La persona de contacto debe confirmar su autorización para gestionar vacantes.");
            }
            if (empresa.constanciaFiscal?.resultado !== "VALIDADA") {
                throw new ErrorProcesoSeleccion("Antes de aprobar, revisa y valida la Constancia de Situación Fiscal.");
            }
        
            await actualizarEmpresa(tx, original, {
                estatus_verificacion: "APROBADA",
                motivo_rechazo: null // limpiamos en caso de que venga de un rechazo previo
            });
            await encolarNotificacionEmpresa(tx, original, {
                asunto: "¡Felicidades! Cuenta Aprobada en Joby",
                titulo: "¡Tu empresa ha sido verificada!",
                mensaje: "Nos complace informarte que tu perfil ha sido aprobado por la administración. Ya puedes comenzar a publicar vacantes y conectar con el talento de la UT Chetumal.",
                tipoColor: "SUCCESS",
            });
        });

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al aprobar empresa") };
    }
}

export async function revisarConstanciaFiscal(empresaId: number, coincide: boolean) {
    try {
        if (!Number.isInteger(empresaId) || empresaId < 1) return { error: "Empresa inválida." };
        if (typeof coincide !== "boolean") return { error: "Selecciona el resultado de la revisión." };

        await conEmpresaAdmin(empresaId, "admin.empresas.csf.revisar", async (tx, admin, empresa) => {
            const documento = await tx.documentoVerificacionEmpresa.findUnique({
                where: { empresaId },
                select: {
                    archivoBase64: true,
                    resultado: true,
                    archivoSubidoAt: true,
                    empresa: { select: { estatus_verificacion: true } },
                },
            });

            if (!documento?.archivoBase64 || documento.resultado !== "PENDIENTE") {
                throw new ErrorProcesoSeleccion("No hay una constancia pendiente de revisión.");
            }
            if (empresa.estatus_verificacion !== "PENDIENTE") {
                throw new ErrorProcesoSeleccion("Solo puedes revisar la constancia de un expediente enviado.");
            }

            const resultadoRevision = coincide ? "VALIDADA" : "CORRECCION_REQUERIDA";
            const resultado = await tx.documentoVerificacionEmpresa.updateMany({
                // El documento no tiene updatedAt; fecha de subida + resultado identifican la revision.
                where: { empresaId, archivoSubidoAt: documento.archivoSubidoAt, resultado: documento.resultado },
                data: {
                    archivoBase64: null,
                    resultado: resultadoRevision,
                    revisadaAt: new Date(),
                    revisadaPorId: admin.id,
                },
            });
            if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La constancia cambió. Recarga la página.");
            // RN-EMP-12 (DEC-021): cada revisión queda en un historial que no se sobrescribe; el archivo no se guarda
            await tx.bitacoraAdmin.create({
                data: {
                    actorTipo: ACTOR_ADMIN, adminId: admin.id, accion: ACCION_CSF_REVISADA, objetivoTipo: OBJETIVO_EMPRESA,
                    objetivoId: empresaId, despues: { resultado: resultadoRevision },
                },
            });
        });

        revalidatePath(`/admin/empresas/${empresaId}`);
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "No se pudo registrar la revisión de la constancia.") };
    }
}

export async function rechazarEmpresa(empresaId: number, motivo: string) {
    try {

        if (!motivo.trim()) return { error: "El motivo es obligatorio." };

        await conEmpresaAdmin(empresaId, "admin.empresas.rechazar", async (tx, admin, empresa) => {
            await actualizarEmpresa(tx, empresa, {
                estatus_verificacion: "RECHAZADA",
                motivo_rechazo: motivo
            });

            await tx.documentoVerificacionEmpresa.updateMany({
                where: { empresaId, resultado: "PENDIENTE" },
                data: {
                    archivoBase64: null,
                    archivoSubidoAt: null,
                    revisadaAt: null,
                    revisadaPorId: null,
                },
            });

            // Lo guardamos en el historial del Ping-Pong
            await tx.historialComunicacion.create({
                data: {
                    empresaId,
                    adminId: admin.id,
                    asunto: "Cuenta Rechazada",
                    mensaje: motivo,
                    tipo: "RECHAZO"
                }
            });
            await encolarNotificacionEmpresa(tx, empresa, {
                asunto: "Actualización sobre tu cuenta - Joby",
                titulo: "Cuenta no aprobada",
                mensaje: `Lamentamos informarte que tu solicitud de registro ha sido rechazada por el siguiente motivo:\n\n"${motivo}"\n\nSi consideras que esto es un error, por favor contacta a soporte técnico.`,
                tipoColor: "DANGER",
            });
        });

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al rechazar empresa") };
    }
}

export async function solicitarCorreccion(empresaId: number, asunto: string, mensaje: string) {
    try {

        if (!mensaje.trim()) return { error: "Debes escribir un mensaje de corrección." };

        await conEmpresaAdmin(empresaId, "admin.empresas.revisar", async (tx, admin, empresa) => {
            await actualizarEmpresa(tx, empresa, {
                estatus_verificacion: "REQUIERE_CAMBIOS",
                motivo_rechazo: mensaje, // Para mostrarlo rápido en la UI de empresa o en correos
            });

            await tx.documentoVerificacionEmpresa.updateMany({
                where: empresa.estatus_verificacion === "APROBADA" ? { empresaId } : { empresaId, resultado: "PENDIENTE" },
                data: {
                    ...(empresa.estatus_verificacion === "APROBADA" ? { resultado: "PENDIENTE" } : {}),
                    archivoBase64: null,
                    archivoSubidoAt: null,
                    revisadaAt: null,
                    revisadaPorId: null,
                },
            });

            await tx.historialComunicacion.create({
                data: {
                    empresaId,
                    adminId: admin.id,
                    asunto,
                    mensaje,
                    tipo: "CORRECCION_DATOS"
                }
            });
            await encolarNotificacionEmpresa(tx, empresa, {
                asunto: `Acción Requerida: ${asunto}`,
                titulo: "Se requieren correcciones en tu perfil",
                mensaje: `El administrador ha revisado tu perfil y solicita realizar los siguientes cambios para poder aprobar tu cuenta:\n\n"${mensaje}"\n\nPor favor, ingresa a tu panel para realizar las correcciones solicitadas.`,
                tipoColor: "WARNING",
            });
        });

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al solicitar corrección") };
    }
}

export async function enviarCambioDesdeAprobada(empresaId: number, mensaje: string) {
    try {
        if (!mensaje.trim()) return { error: "El motivo es obligatorio para regresar a revisión." };

        await conEmpresaAdmin(empresaId, "admin.empresas.revisar", async (tx, admin, empresa) => {
            if (empresa.estatus_verificacion !== "APROBADA") {
                throw new ErrorProcesoSeleccion("Solo se pueden solicitar nuevos cambios a una empresa aprobada.");
            }

            await actualizarEmpresa(tx, empresa, {
                estatus_verificacion: "REQUIERE_CAMBIOS",
                motivo_rechazo: mensaje,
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
            await encolarNotificacionEmpresa(tx, empresa, {
                asunto: "Acción Requerida: Cambios en tu cuenta",
                titulo: "Necesitamos que actualices tu información",
                mensaje: `Tu cuenta verificada debe pasar nuevamente por revisión. Por favor realiza los ajustes solicitados y vuelve a adjuntar la Constancia de Situación Fiscal.\n\n"${mensaje}"`,
                tipoColor: "WARNING",
            });
        });

        revalidatePath("/admin/dashboard");
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al solicitar nuevos cambios.") };
    }
}

export async function suspenderEmpresa(empresaId: number, motivo: string) {
    try {

        if (!motivo.trim()) return { error: "El motivo de suspensión es obligatorio." };

        // 1. Damos de baja la empresa (Suspensión)
        await conEmpresaAdmin(empresaId, "admin.empresas.suspender", async (tx, admin, empresa) => {
            await actualizarEmpresa(tx, empresa, {
                estatus_verificacion: "SUSPENDIDA",
                motivo_rechazo: motivo
            });

            await tx.documentoVerificacionEmpresa.updateMany({
                where: { empresaId, resultado: "PENDIENTE" },
                data: {
                    archivoBase64: null,
                    archivoSubidoAt: null,
                    revisadaAt: null,
                    revisadaPorId: null,
                },
            });

            // La suspension detiene intake; conserva estados terminales y reservas.
            const rutas = await tx.vacante.findMany({ where: { empresaId }, select: { id: true }, orderBy: { id: "asc" } });
            for (const ruta of rutas) {
                await tx.$queryRaw`SELECT id FROM "Vacante" WHERE id = ${ruta.id} AND "empresaId" = ${empresaId} FOR UPDATE`;
                const vacante = await tx.vacante.findUnique({ where: { id: ruta.id, empresaId } });
                if (!vacante || vacante.estatus !== "ABIERTA" || vacante.procesoConcluidoAt !== null) continue;
                const resultado = await tx.vacante.updateMany({
                    where: { id: vacante.id, empresaId, updatedAt: vacante.updatedAt,
                        estatus: vacante.estatus, procesoConcluidoAt: vacante.procesoConcluidoAt },
                    data: { estatus: "PAUSADA" },
                });
                if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La vacante cambió. Recarga la página.");
            }

            // 3. Registramos la suspensión
            await tx.historialComunicacion.create({
                data: {
                    empresaId,
                    adminId: admin.id,
                    asunto: "AVISO IMPORTANTE: Cuenta Suspendida",
                    mensaje: motivo,
                    tipo: "SUSPENSION"
                }
            });
            await encolarNotificacionEmpresa(tx, empresa, {
                asunto: "AVISO IMPORTANTE: Cuenta Suspendida",
                titulo: "Tu cuenta ha sido suspendida",
                mensaje: `Te informamos que tu cuenta y todas tus vacantes activas han sido suspendidas por el siguiente motivo:\n\n"${motivo}"\n\nEsta acción es inmediata. Si deseas apelar esta decisión, por favor comunícate con la coordinación de vinculación de la UTCH.`,
                tipoColor: "DANGER",
            });
        });

        revalidatePath("/admin/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al suspender empresa") };
    }
}

export async function reactivarEmpresa(empresaId: number, motivo: string) {
    try {
        if (!motivo.trim()) return { error: "El motivo de reactivación es obligatorio." };

        await conEmpresaAdmin(empresaId, "admin.empresas.reactivar", async (tx, admin, empresa) => {
            if (empresa.estatus_verificacion !== "RECHAZADA" && empresa.estatus_verificacion !== "SUSPENDIDA") {
                throw new ErrorProcesoSeleccion("Solo se pueden reactivar empresas rechazadas o suspendidas.");
            }

            await actualizarEmpresa(tx, empresa, {
                estatus_verificacion: "PENDIENTE",
                motivo_rechazo: null,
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
            await encolarNotificacionEmpresa(tx, empresa, {
                asunto: "Has sido reactivada en Joby",
                titulo: "Volvamos a revisar tu empresa",
                mensaje: `${motivo}\n\nTu expediente pasó otra vez a revisión. Vuelve a adjuntar tu Constancia de Situación Fiscal cuando esté lista.`,
                tipoColor: "INFO",
            });
        });

        revalidatePath("/admin/dashboard");
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error: unknown) {
        return { error: mensajeError(error, "Error al reactivar empresa") };
    }
}
