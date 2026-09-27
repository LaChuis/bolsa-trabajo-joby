"use server"
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { guardarArchivo, eliminarArchivo } from "@/lib/uploadService";
import { validarImagenSegura, validarPdfSeguro } from "@/lib/fileSecurity";
import { toTitleCase } from "@/lib/toTitleCase";
import { calcularProgresoEmpresa } from "@/lib/perfilEmpresa";
import { z } from "zod";

const datosLegalesEmpresaSchema = z.object({
    rfc: z.string().trim().toUpperCase().regex(/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/, "RFC inválido."),
    razon_social: z.string().trim().min(3).max(200),
    estado: z.string().trim().min(1),
    municipio: z.string().trim().min(1),
});

const datosContactoEmpresaSchema = z.object({
    nombre: z.string().trim().min(2).max(100),
    apellidoPaterno: z.string().trim().min(2).max(100),
    apellidoMaterno: z.string().trim().max(100).optional().or(z.literal("")),
    cargo_contacto: z.string().trim().min(2).max(150),
    telefono_contacto: z.string().regex(/^\d{10}$/).optional().or(z.literal("")),
    contactoAutorizado: z.boolean().refine((value) => value, "Confirma que estás autorizado para gestionar vacantes de la empresa."),
});

// =============================================================================
// PASO 1: Datos Legales y Ubicación
// =============================================================================
export async function guardarPaso1Empresa(data: {
    rfc: string;
    razon_social: string;
    estado: string;
    municipio: string;
}) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const parsed = datosLegalesEmpresaSchema.safeParse(data);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Revisa los datos legales." };

    try {
        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                rol: true,
                empresa: {
                    select: {
                        id: true,
                        rfc: true,
                        razon_social: true,
                        estatus_verificacion: true,
                    },
                },
            },
        });

        if (!usuario || usuario.rol !== "EMPRESA" || !usuario.empresa) return { error: "No autorizado" };
        if (!["SIN_ENVIAR", "REQUIERE_CAMBIOS", "PENDIENTE"].includes(usuario.empresa.estatus_verificacion)) {
            return { error: "No puedes modificar los datos legales mientras la solicitud está en revisión." };
        }

        // Verificar que el RFC no esté ya en uso por OTRA empresa
        const rfcExistente = await prisma.empresa.findFirst({
            where: {
                rfc: parsed.data.rfc,
                NOT: { usuarioId: session.userId }
            }
        });
        if (rfcExistente) return { error: "Este RFC ya está registrado por otra empresa." };

        const cambioDatosFiscales =
            usuario.empresa.rfc !== parsed.data.rfc ||
            usuario.empresa.razon_social !== parsed.data.razon_social;

        await prisma.$transaction(async (tx) => {
            await tx.empresa.update({
                where: { id: usuario.empresa!.id },
                data: parsed.data,
            });

            if (cambioDatosFiscales) {
                await tx.documentoVerificacionEmpresa.updateMany({
                    where: { empresaId: usuario.empresa!.id },
                    data: {
                        archivoBase64: null,
                        archivoSubidoAt: null,
                        resultado: "PENDIENTE",
                        revisadaAt: null,
                        revisadaPorId: null,
                    },
                });
            }
        });

        revalidatePath("/empresa/perfil-empresa");
        return { success: true };
    } catch (error) {
        console.error("Error guardando paso 1 empresa:", error);
        return { error: "Error al guardar los datos legales" };
    }
}

export async function guardarConstanciaFiscal(formData: FormData) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const archivo = formData.get("constanciaFiscal");
    if (!(archivo instanceof File)) return { error: "Selecciona la Constancia de Situación Fiscal en PDF." };

    const validacion = await validarPdfSeguro(archivo, 4 * 1024 * 1024);
    if (!validacion.valido || !validacion.buffer) return { error: validacion.error || "El PDF no es válido." };

    try {
        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                rol: true,
                empresa: { select: { id: true, estatus_verificacion: true } },
            },
        });

        if (!usuario || usuario.rol !== "EMPRESA" || !usuario.empresa) return { error: "No autorizado" };
        if (!["SIN_ENVIAR", "REQUIERE_CAMBIOS", "PENDIENTE"].includes(usuario.empresa.estatus_verificacion)) {
            return { error: "No puedes actualizar la constancia mientras la solicitud está en revisión." };
        }

        await prisma.documentoVerificacionEmpresa.upsert({
            where: { empresaId: usuario.empresa.id },
            create: {
                empresaId: usuario.empresa.id,
                archivoBase64: validacion.buffer.toString("base64"),
                archivoSubidoAt: new Date(),
            },
            update: {
                archivoBase64: validacion.buffer.toString("base64"),
                archivoSubidoAt: new Date(),
                resultado: "PENDIENTE",
                revisadaAt: null,
                revisadaPorId: null,
            },
        });

        revalidatePath("/empresa/perfil-empresa/editar/paso-1");
        revalidatePath("/empresa/inicio");
        return { success: true };
    } catch (error) {
        console.error("Error guardando Constancia de Situación Fiscal:", error);
        return { error: "No se pudo guardar la constancia. Intenta de nuevo." };
    }
}

// =============================================================================
// PASO 2: Datos del Reclutador (con auto-capitalización)
// =============================================================================
export async function guardarPaso2Empresa(data: {
    nombre: string;
    apellidoPaterno: string;
    apellidoMaterno?: string;
    cargo_contacto: string;
    telefono_contacto?: string;
    contactoAutorizado: boolean;
}) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const parsed = datosContactoEmpresaSchema.safeParse(data);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Revisa los datos del contacto." };

    try {
        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                rol: true,
                empresa: { select: { estatus_verificacion: true } },
            },
        });

        if (!usuario || usuario.rol !== "EMPRESA" || !usuario.empresa) return { error: "No autorizado" };
        if (!["SIN_ENVIAR", "REQUIERE_CAMBIOS", "APROBADA"].includes(usuario.empresa.estatus_verificacion)) {
            return { error: "No puedes modificar los datos del contacto mientras la solicitud está en revisión." };
        }

        await prisma.empresa.update({
            where: { usuarioId: session.userId },
            data: {
                nombre: toTitleCase(parsed.data.nombre),
                apellidoPaterno: toTitleCase(parsed.data.apellidoPaterno),
                apellidoMaterno: parsed.data.apellidoMaterno ? toTitleCase(parsed.data.apellidoMaterno) : null,
                cargo_contacto: toTitleCase(parsed.data.cargo_contacto),
                telefono_contacto: parsed.data.telefono_contacto || null,
                contactoAutorizado: parsed.data.contactoAutorizado,
                contactoAutorizadoAt: new Date(),
            }
        });
        revalidatePath("/empresa/perfil-empresa");
        return { success: true };
    } catch (error) {
        console.error("Error guardando paso 2 empresa:", error);
        return { error: "Error al guardar los datos del reclutador" };
    }
}

// =============================================================================
// PASO 3: Marketing (Descripción, Sitio Web, Enlaces)
// =============================================================================
export async function guardarPaso3Empresa(data: {
    descripcion?: string;
    sitio_web?: string;
    linkedin?: string;
    facebook?: string;
}) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        await prisma.empresa.update({
            where: { usuarioId: session.userId },
            data: {
                descripcion: data.descripcion || null,
                sitio_web: data.sitio_web || null,
                enlaces: {
                    linkedin: data.linkedin || "",
                    facebook: data.facebook || "",
                }
            }
        });
        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch (error) {
        console.error("Error guardando paso 3 empresa:", error);
        return { error: "Error al guardar la información de marketing" };
    }
}

// =============================================================================
// LOGO: Subir y eliminar logo de empresa
// =============================================================================
export async function actualizarLogoEmpresa(formData: FormData) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const archivo = formData.get("logo") as File;
    const validacion = await validarImagenSegura(archivo, 2 * 1024 * 1024);
    if (!validacion.valido) return { error: validacion.error };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario || usuario.rol !== "EMPRESA" || !usuario.empresa) return { error: "Empresa no encontrada" };

        // 1. Borramos el viejo si existía
        if (usuario.empresa.logo_url) {
            await eliminarArchivo(usuario.empresa.logo_url);
        }

        // Usamos el servicio escalable con tipo y buffer verificados
        const urlLogo = await guardarArchivo(
            archivo,
            "logos",
            `logo-${usuario.empresa.id}`,
            validacion.mimeType,
            validacion.buffer
        );

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: { logo_url: urlLogo }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch (error) {
        console.error("Error al actualizar logo:", error);
        return { error: "Error interno al guardar el logo" };
    }
}

export async function eliminarLogoEmpresa() {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario?.empresa) return { error: "Empresa no encontrada" };

        // Eliminamos el archivo del servidor
        if (usuario.empresa.logo_url) {
            await eliminarArchivo(usuario.empresa.logo_url);
        }

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: { logo_url: null }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch {
        return { error: "No se pudo eliminar el logo" };
    }
}

// =============================================================================
// BANNER: Subir y eliminar banner de empresa (Panorámico)
// =============================================================================
export async function actualizarBannerEmpresa(formData: FormData) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const archivo = formData.get("banner") as File;
    const validacion = await validarImagenSegura(archivo, 3 * 1024 * 1024);
    if (!validacion.valido) return { error: validacion.error };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario?.empresa) return { error: "Empresa no encontrada" };

        if (usuario.empresa.banner_url) {
            await eliminarArchivo(usuario.empresa.banner_url);
        }

        const urlBanner = await guardarArchivo(
            archivo,
            "banners",
            `banner-${usuario.empresa.id}`,
            validacion.mimeType,
            validacion.buffer
        );

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: { banner_url: urlBanner }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath(`/perfil-publico-empresa/${usuario.empresa.id}`);
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch (error) {
        console.error("Error al actualizar banner:", error);
        return { error: "Error interno al guardar el banner" };
    }
}

export async function eliminarBannerEmpresa() {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario?.empresa) return { error: "Empresa no encontrada" };

        if (usuario.empresa.banner_url) {
            await eliminarArchivo(usuario.empresa.banner_url);
        }

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: { banner_url: null }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch {
        return { error: "No se pudo eliminar el banner" };
    }
}

// =============================================================================
// FOTOS DE INSTALACIONES: Agregar y eliminar
// =============================================================================
export async function agregarFotoEmpresa(formData: FormData) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    const archivo = formData.get("foto") as File;
    const validacion = await validarImagenSegura(archivo, 3 * 1024 * 1024);
    if (!validacion.valido) return { error: validacion.error };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario?.empresa) return { error: "Empresa no encontrada" };

        // Límite de 5 fotos
        if (usuario.empresa.fotos_empresa.length >= 5) {
            return { error: "Máximo 5 fotos permitidas. Elimina una para subir otra." };
        }

        const urlFoto = await guardarArchivo(
            archivo,
            "empresas-fotos",
            `empresa-${usuario.empresa.id}`,
            validacion.mimeType,
            validacion.buffer
        );

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: {
                fotos_empresa: {
                    push: urlFoto
                }
            }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true, url: urlFoto };
    } catch (error) {
        console.error("Error al agregar foto:", error);
        return { error: "Error al subir la foto" };
    }
}

export async function eliminarFotoEmpresa(urlFoto: string) {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario?.empresa) return { error: "Empresa no encontrada" };

        // Borramos el archivo físico
        await eliminarArchivo(urlFoto);

        // Filtramos la foto eliminada del array
        const fotosActualizadas = usuario.empresa.fotos_empresa.filter(url => url !== urlFoto);

        await prisma.empresa.update({
            where: { id: usuario.empresa.id },
            data: { fotos_empresa: fotosActualizadas }
        });

        revalidatePath("/empresa/perfil-empresa");
        revalidatePath("/admin", "layout");
        return { success: true };
    } catch {
        return { error: "No se pudo eliminar la foto" };
    }
}

// =============================================================================
// ENVIAR SOLICITUD DE VERIFICACIÓN
// =============================================================================
export async function enviarSolicitudVerificacion() {
    const session = await getSession();
    if (!session) return { error: "No autorizado" };

    try {
        const usuario = await prisma.user.findUnique({ where: { id: session.userId }, include: { empresa: true } });
        if (!usuario || usuario.rol !== "EMPRESA" || !usuario.empresa) return { error: "Empresa no encontrada" };

        // Solo permitir si el estatus es SIN_ENVIAR o REQUIERE_CAMBIOS
        if (usuario.empresa.estatus_verificacion !== "SIN_ENVIAR" && usuario.empresa.estatus_verificacion !== "REQUIERE_CAMBIOS") {
            return { error: "Tu solicitud ya fue enviada o no se puede reenviar." };
        }

        const empresa = usuario.empresa;
        const constanciaFiscal = await prisma.documentoVerificacionEmpresa.findUnique({
            where: { empresaId: empresa.id },
            select: { archivoSubidoAt: true, resultado: true },
        });
        const constanciaFiscalLista =
            constanciaFiscal?.resultado === "VALIDADA" ||
            (constanciaFiscal?.resultado === "PENDIENTE" && Boolean(constanciaFiscal.archivoSubidoAt));
        if (!constanciaFiscalLista) {
            return { error: "Adjunta la Constancia de Situación Fiscal para enviar tu expediente a revisión." };
        }
        const { progreso } = calcularProgresoEmpresa({ ...empresa, constanciaFiscalLista });

        if (progreso < 100) {
            return { error: `Tu perfil está al ${progreso}%. Complétalo al 100% para poder enviar la solicitud.` };
        }

        await prisma.empresa.update({
            where: { id: empresa.id },
            data: {
                estatus_verificacion: "PENDIENTE",
                motivo_rechazo: null, // Limpiar el motivo de rechazo anterior si existía
            }
        });

        revalidatePath("/empresa");
        return { success: true };
    } catch (error) {
        console.error("Error al enviar solicitud:", error);
        return { error: "Error al enviar la solicitud de verificación" };
    }
}
