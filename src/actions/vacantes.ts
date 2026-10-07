"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { EstatusVacante, type Empresa, type Prisma, type Vacante } from "@prisma/client"
import { getSession } from "@/lib/session"
import { bloquearCuentaActor, contarOcupacionVigente, ejecutarTransaccionSeleccion, ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion"
import { esFechaCierreVacanteValida, parseFechaLimiteVacanteToLocalDate } from "@/lib/vacanteFechaLimite"
import { fechaLimiteVigente } from "@/lib/vacanteEstatus"
import { encodeId } from "@/lib/hash"
import { urlCortaVacante, urlPerfilPublicoVacante } from "@/lib/vacanteUrls"

const sueldoVacante = z
    .number("El sueldo debe ser un número.")
    .int("El sueldo debe ser un número entero.")
    .min(0, "El sueldo no puede ser negativo.")
    .refine(Number.isSafeInteger, "El sueldo es demasiado grande.")
    .optional()
    .nullable()

const vacanteCamposComunes = {
    titulo: z.string().trim().min(5, "El título debe tener al menos 5 caracteres").max(100),
    descripcion: z.string().trim().min(20, "La descripción debe ser más detallada (mín. 20 caracteres)"),
    tipo_contrato: z.enum(["ESTADIA", "MEDIO_TIEMPO", "TIEMPO_COMPLETO"]),
    modalidad: z.enum(["PRESENCIAL", "HIBRIDO", "REMOTO"]),
    estado: z.string().trim().min(2, "Selecciona un estado"),
    municipio: z.string().trim().min(2, "Selecciona un municipio"),
    habilidades_req: z.array(z.string().trim().min(1, "Los requisitos no pueden estar vacíos.")),
    idiomas_req: z.array(z.string().trim().min(1, "Los requisitos no pueden estar vacíos.")),
    sueldo_min: sueldoVacante,
    sueldo_max: sueldoVacante,
    numPosiciones: z.coerce.number().int().min(1, "Mínimo 1 plaza").max(99, "Máximo 99 plazas").default(1),
    horario: z
        .string()
        .regex(
            /^([01][0-9]|2[0-3]):[0-5][0-9] - ([01][0-9]|2[0-3]):[0-5][0-9]$/,
            "Formato inválido. Usa: HH:mm - HH:mm (24h)"
        )
        .optional()
        .nullable(),
}

/**
 * Fecha de cierre compartida por creación, edición y extensión.
 * Si se conserva la fecha original de la vacante, se acepta tal cual solo
 * cuando sigue vigente; una fecha original ya vencida obliga a elegir una nueva.
 */
function schemaFechaCierre(fechaLimiteConservable?: string | null) {
    return z
        .string()
        .min(1, "Selecciona la fecha de cierre de la vacante")
        .refine((val) => {
            if (fechaLimiteConservable && val === fechaLimiteConservable) return true
            return esFechaCierreVacanteValida(val)
        }, {
            message: "La fecha de cierre debe ser como mínimo mañana",
        })
        .transform((val) => parseFechaLimiteVacanteToLocalDate(val))
}

type DatosVacanteValidada = {
    habilidades_req: string[];
    idiomas_req: string[];
    sueldo_min?: number | null;
    sueldo_max?: number | null;
};

const tieneRequisito = (data: DatosVacanteValidada): boolean =>
    data.habilidades_req.length > 0 || data.idiomas_req.length > 0;

const sueldosCoherentes = (data: DatosVacanteValidada): boolean =>
    data.sueldo_min == null || data.sueldo_max == null || data.sueldo_min <= data.sueldo_max;

const REQUISITO_FALTANTE = {
    message: "Debes añadir al menos una habilidad o idioma requerido.",
    path: ["habilidades_req"],
};

const SUELDO_INCOHERENTE = {
    message: "El sueldo mínimo no puede ser mayor que el máximo.",
    path: ["sueldo_max"],
};

const vacanteSchema = z
    .object({
        ...vacanteCamposComunes,
        fecha_limite: schemaFechaCierre(),
    })
    .refine(tieneRequisito, REQUISITO_FALTANTE)
    .refine(sueldosCoherentes, SUELDO_INCOHERENTE);

const vacanteExtensionSchema = z.object({
    fecha_limite: schemaFechaCierre(),
});

function crearSchemaEdicion(fechaLimiteOriginal?: string | null) {
    return z
        .object({
            ...vacanteCamposComunes,
            numPosiciones: vacanteCamposComunes.numPosiciones.removeDefault().optional(),
            fecha_limite: schemaFechaCierre(fechaLimiteOriginal),
        })
        .refine(tieneRequisito, REQUISITO_FALTANTE)
        .refine(sueldosCoherentes, SUELDO_INCOHERENTE);
}

export type CrearVacanteInput = z.input<typeof vacanteSchema>
export type { VacanteEmpresaDTO as VacanteItemConPostulaciones } from "@/lib/vacanteEmpresa";

function formatToLocalDateString(date: Date | null | undefined): string | null {
    if (!date) return null
    const d = new Date(date)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${day}`
}

async function conEmpresa<T>(operacion: (tx: Prisma.TransactionClient, empresa: Empresa) => Promise<T>) {
    const session = await getSession()
    if (!session) throw new ErrorProcesoSeleccion("Sesión expirada o perfil empresarial no encontrado.")
    return ejecutarTransaccionSeleccion(async (tx) => {
        const actor = await bloquearCuentaActor(tx, { usuarioId: session.userId, rol: "EMPRESA" })
        if (!actor.empresa) throw new ErrorProcesoSeleccion("Perfil empresarial no encontrado.")
        await tx.$queryRaw`SELECT id FROM "Empresa" WHERE id = ${actor.empresa.id} FOR UPDATE`
        const empresa = await tx.empresa.findUnique({ where: { id: actor.empresa.id, usuarioId: actor.id } })
        if (!empresa) throw new ErrorProcesoSeleccion("Perfil empresarial no encontrado.")
        return operacion(tx, empresa)
    })
}

function condicionVacante(vacante: Vacante) {
    return { id: vacante.id, empresaId: vacante.empresaId, updatedAt: vacante.updatedAt,
        estatus: vacante.estatus, procesoConcluidoAt: vacante.procesoConcluidoAt }
}

async function bloquearVacantePropia(tx: Prisma.TransactionClient, id: number, empresaId: number) {
    await tx.$queryRaw`SELECT id FROM "Vacante" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`
    return tx.vacante.findUnique({ where: { id, empresaId } })
}

async function actualizarVacante(tx: Prisma.TransactionClient, vacante: Vacante, data: Prisma.VacanteUpdateManyMutationInput) {
    const resultado = await tx.vacante.updateMany({ where: condicionVacante(vacante), data })
    if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La vacante cambió. Recarga la página e intenta de nuevo.")
}

function mensajeError(error: unknown) {
    return error instanceof ErrorProcesoSeleccion ? error.message : "No se pudo completar la operación. Intenta de nuevo."
}

function revalidarRutasVacante() {
    revalidatePath("/empresa/vacantes")
    revalidatePath("/inicio")
}

export async function crearVacanteAction(datos: unknown) {
    try {
        await conEmpresa(async (tx, empresa) => {

            if (empresa.estatus_verificacion !== "APROBADA") {
                throw new ErrorProcesoSeleccion(
                    "Acceso Denegado: Su cuenta corporativa aún no ha sido validada por la administración de la UTCH."
                )
            }

            const validacion = vacanteSchema.safeParse(datos)
            if (!validacion.success) {
                const issues = validacion.error.issues || []
                const erroresDetallados = issues
                    .map((e) => `${(e.path || []).join(".") || "campo"}: ${e.message}`)
                    .join(" | ")
                throw new ErrorProcesoSeleccion(`Datos inválidos: ${erroresDetallados}`)
            }

            const data = validacion.data

            await tx.vacante.create({
                data: {
                    empresaId: empresa.id,
                    titulo: data.titulo,
                    descripcion: data.descripcion,
                    tipo_contrato: data.tipo_contrato,
                    modalidad: data.modalidad,
                    estado: data.estado,
                    municipio: data.municipio,
                    habilidades_req: data.habilidades_req || [],
                    idiomas_req: data.idiomas_req || [],
                    sueldo_min: data.sueldo_min,
                    sueldo_max: data.sueldo_max,
                    numPosiciones: data.numPosiciones || 1,
                    horario: data.horario,
                    fecha_limite: data.fecha_limite,
                    estatus: EstatusVacante.ABIERTA,
                },
            })
        })

        revalidarRutasVacante()
        return { success: true, message: "¡Vacante publicada exitosamente!" }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function editarVacanteAction(id: number, datos: unknown) {
    try {
        await conEmpresa(async (tx, empresa) => {
            const vacanteExistente = await bloquearVacantePropia(tx, id, empresa.id)

            if (!vacanteExistente || vacanteExistente.empresaId !== empresa.id) {
                throw new ErrorProcesoSeleccion("La vacante no existe o no tienes permiso para editarla.")
            }

            if (
                vacanteExistente.procesoConcluidoAt !== null ||
                vacanteExistente.estatus === EstatusVacante.VENCIDA ||
                vacanteExistente.estatus === EstatusVacante.CERRADA
            ) {
                throw new ErrorProcesoSeleccion(
                    "Esta vacante ya no se puede editar. Extiende la convocatoria o consulta el historial de candidatos."
                )
            }

            const fechaLimiteOriginal = formatToLocalDateString(vacanteExistente.fecha_limite)
            // Solo se conserva la fecha original si sigue vigente; si ya venció,
            // la edición debe traer una fecha nueva (no se reinterpreta el pasado).
            const originalVigente =
                fechaLimiteOriginal !== null && esFechaCierreVacanteValida(fechaLimiteOriginal)
            const schemaEdicion = crearSchemaEdicion(originalVigente ? fechaLimiteOriginal : null)

            const validacion = schemaEdicion.safeParse(datos)
            if (!validacion.success) {
                const issues = validacion.error.issues || []
                const erroresDetallados = issues
                    .map((e) => `${(e.path || []).join(".") || "campo"}: ${e.message}`)
                    .join(" | ")
                throw new ErrorProcesoSeleccion(`Datos inválidos: ${erroresDetallados}`)
            }

            const data = validacion.data

            const tienePostulaciones = await tx.postulacion.count({ where: { vacanteId: id } }) > 0
            if (tienePostulaciones && data.tipo_contrato !== vacanteExistente.tipo_contrato) {
                throw new ErrorProcesoSeleccion("No se puede modificar el tipo de contrato porque ya hay alumnos postulados.")
            }
            const capacidad = data.numPosiciones ?? vacanteExistente.numPosiciones
            const ocupacion = await contarOcupacionVigente(tx, id, new Date())
            if (capacidad < ocupacion) throw new ErrorProcesoSeleccion("Las plazas no pueden ser menores que las reservas vigentes y plazas confirmadas.")
            await actualizarVacante(tx, vacanteExistente, {
                titulo: data.titulo,
                descripcion: data.descripcion,
                tipo_contrato: data.tipo_contrato,
                modalidad: data.modalidad,
                estado: data.estado,
                municipio: data.municipio,
                habilidades_req: data.habilidades_req || [],
                idiomas_req: data.idiomas_req || [],
                sueldo_min: data.sueldo_min,
                sueldo_max: data.sueldo_max,
                numPosiciones: capacidad,
                horario: data.horario,
                fecha_limite: data.fecha_limite,
            })
        })

        revalidarRutasVacante()
        return { success: true, message: "¡Vacante actualizada exitosamente!" }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function cambiarEstatusVacanteAction(
    id: number,
    nuevoEstatus: "ABIERTA" | "PAUSADA"
) {
    try {
        await conEmpresa(async (tx, empresa) => {
            const vacante = await bloquearVacantePropia(tx, id, empresa.id)

            if (!vacante) throw new ErrorProcesoSeleccion("Vacante no encontrada o no pertenece a tu empresa")

            if (vacante.estatus === EstatusVacante.CERRADA) {
                throw new ErrorProcesoSeleccion("Esta vacante está cerrada y no se puede modificar.")
            }

            if (vacante.estatus === EstatusVacante.VENCIDA) {
                throw new ErrorProcesoSeleccion(
                    "La convocatoria ya venció. Usa «Extender convocatoria» para publicarla de nuevo."
                )
            }

            if (nuevoEstatus === "ABIERTA") {
                if (vacante.procesoConcluidoAt) throw new ErrorProcesoSeleccion("El proceso de selección ya concluyó y no puede reabrirse.")
                if (empresa.estatus_verificacion !== "APROBADA") {
                    throw new ErrorProcesoSeleccion(
                        "Acceso Denegado: Solo las empresas verificadas pueden publicar vacantes en la bolsa."
                    )
                }
                if (!fechaLimiteVigente(vacante.fecha_limite)) {
                    throw new ErrorProcesoSeleccion(
                        "La fecha de cierre ya pasó. Extiende la convocatoria con una nueva fecha antes de reactivar."
                    )
                }
                if (vacante.estatus !== EstatusVacante.PAUSADA) {
                    throw new ErrorProcesoSeleccion("Solo puedes reactivar vacantes que están pausadas.")
                }
            } else if (nuevoEstatus === "PAUSADA") {
                if (vacante.estatus !== EstatusVacante.ABIERTA) {
                    throw new ErrorProcesoSeleccion("Solo puedes pausar vacantes que están abiertas.")
                }
            } else throw new ErrorProcesoSeleccion("Estatus inválido.")

            await actualizarVacante(tx, vacante, {
                estatus:
                    nuevoEstatus === "ABIERTA"
                        ? EstatusVacante.ABIERTA
                        : EstatusVacante.PAUSADA,
            })
        })

        revalidarRutasVacante()
        return {
            success: true,
            message: nuevoEstatus === "ABIERTA" ? "Vacante reactivada" : "Vacante pausada",
        }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function extenderVacanteAction(id: number, fecha_limite: string) {
    try {
        await conEmpresa(async (tx, empresa) => {

            if (empresa.estatus_verificacion !== "APROBADA") {
                throw new ErrorProcesoSeleccion(
                    "Acceso Denegado: Solo las empresas verificadas pueden publicar vacantes en la bolsa."
                )
            }

            const vacante = await bloquearVacantePropia(tx, id, empresa.id)

            if (!vacante) throw new ErrorProcesoSeleccion("Vacante no encontrada o no pertenece a tu empresa")
            if (vacante.procesoConcluidoAt) throw new ErrorProcesoSeleccion("El proceso de selección ya concluyó y no puede reabrirse.")

            if (vacante.estatus === EstatusVacante.CERRADA) {
                throw new ErrorProcesoSeleccion("Esta vacante está cerrada definitivamente.")
            }

            const validacionFecha = vacanteExtensionSchema.safeParse({
                fecha_limite: typeof fecha_limite === "string" ? fecha_limite.trim() : fecha_limite,
            })
            if (!validacionFecha.success) {
                const mensaje = validacionFecha.error.issues[0]?.message
                throw new ErrorProcesoSeleccion(mensaje || "La nueva fecha de cierre debe ser como mínimo mañana.")
            }

            await actualizarVacante(tx, vacante, {
                fecha_limite: validacionFecha.data.fecha_limite,
                estatus: EstatusVacante.ABIERTA,
                cerrada_en: null,
            })
        })

        revalidarRutasVacante()
        return { success: true, message: "¡Convocatoria extendida y reabierta!" }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function cerrarVacanteAction(id: number) {
    try {
        const yaCerrada = await conEmpresa(async (tx, empresa) => {
            const vacante = await bloquearVacantePropia(tx, id, empresa.id)

            if (!vacante) throw new ErrorProcesoSeleccion("Vacante no encontrada o no pertenece a tu empresa")

            if (vacante.estatus === EstatusVacante.CERRADA || vacante.procesoConcluidoAt !== null) {
                return true
            }

            await actualizarVacante(tx, vacante, {
                estatus: EstatusVacante.CERRADA,
                cerrada_en: new Date(),
            })
            return false
        })

        revalidarRutasVacante()
        return { success: true, message: yaCerrada ? "La recepción de postulaciones ya estaba cerrada." : "Recepción de postulaciones cerrada. Puedes continuar evaluando candidatos." }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function concluirSeleccionVacanteAction(id: number) {
    try {
        const yaConcluida = await conEmpresa(async (tx, empresa) => {
            if (empresa.estatus_verificacion !== "APROBADA") {
                throw new ErrorProcesoSeleccion("Solo las empresas verificadas pueden concluir la selección de candidatos.")
            }
            const vacante = await bloquearVacantePropia(tx, id, empresa.id)
            if (!vacante || vacante.empresaId !== empresa.id) {
                throw new ErrorProcesoSeleccion("Vacante no encontrada o no pertenece a tu empresa")
            }
            if (vacante.procesoConcluidoAt !== null) return true

            const ahora = new Date()
            await actualizarVacante(tx, vacante, {
                procesoConcluidoAt: ahora,
                causaConclusion: "CANCELADA_EMPRESA",
                estatus: EstatusVacante.CERRADA,
                cerrada_en: vacante.cerrada_en ?? ahora,
            })
            const trabajoActivo = await tx.trabajoCierre.findFirst({
                where: { vacanteId: id, estado: { in: ["PENDIENTE", "EN_PROCESO"] } },
                select: { id: true },
            })
            if (!trabajoActivo) {
                // Incluye la gracia: el worker difiere esas candidaturas, no las pierde.
                const totalAfectadas = await tx.postulacion.count({ where: {
                    vacanteId: id, estatus: { in: ["ENVIADA", "VISTA", "EN_REVISION"] },
                } })
                await tx.trabajoCierre.create({ data: {
                    vacanteId: id, estado: "PENDIENTE", version: 1, totalAfectadas,
                } })
            }
            return false
        })

        revalidarRutasVacante()
        revalidatePath("/empresa/inicio")
        revalidatePath("/empresa/candidatos/[vacanteHashId]", "page")
        revalidatePath("/perfil-estudiante-snapshot/[id]", "page")
        revalidatePath("/mis-postulaciones")
        return { success: true, message: yaConcluida ? "La selección de candidatos ya había concluido." : "Selección concluida. Las ofertas emitidas conservan su plazo original de confirmación." }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}

export async function eliminarVacanteAction(id: number) {
    try {
        await conEmpresa(async (tx, empresa) => {
            const vacante = await bloquearVacantePropia(tx, id, empresa.id)

            if (!vacante) throw new ErrorProcesoSeleccion("No puedes eliminar esta vacante")
            if (vacante.estatus === EstatusVacante.CERRADA || vacante.procesoConcluidoAt !== null ||
                vacante.causaConclusion !== null || vacante.cerrada_en !== null) {
                throw new ErrorProcesoSeleccion("No puedes eliminar una vacante con historial de cierre o conclusión.")
            }

            await tx.$queryRaw`SELECT id FROM "Postulacion" WHERE "vacanteId" = ${id} ORDER BY id FOR UPDATE`
            await tx.$queryRaw`SELECT id FROM "AsignacionPlaza" WHERE "vacanteId" = ${id} ORDER BY id FOR UPDATE`
            const referencias = await Promise.all([
                tx.postulacion.count({ where: { vacanteId: id } }),
                tx.asignacionPlaza.count({ where: { vacanteId: id } }),
                tx.trabajoCierre.count({ where: { vacanteId: id } }),
                tx.publicacion.count({ where: { vacanteId: id } }),
                tx.solicitudContacto.count({ where: { vacanteId: id } }),
                tx.conversacion.count({ where: { vacanteId: id } }),
            ])
            if (referencias.some((cantidad) => cantidad > 0)) {
                throw new ErrorProcesoSeleccion("No puedes eliminar una vacante con postulaciones o historial relacionado.")
            }

            // Referencias sin FK: solo identificadores estructurados y enlaces exactos conocidos.
            const origen = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL
                ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
                : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"))
            const rutas = [`/empresa/candidatos/${encodeId(id)}`, `/vacantes/${id}`,
                urlCortaVacante(empresa.id, id), urlPerfilPublicoVacante(empresa.id, id)]
            const enlaces = [...rutas, ...rutas.map((ruta) => `${origen}${ruta}`)]
            const [correos, notificaciones] = await Promise.all([
                tx.outboxEvento.count({ where: { enlace: { in: enlaces } } }),
                tx.notificacion.count({ where: { OR: [
                    { datos: { path: ["vacanteId"], equals: id } },
                    { enlace: { in: enlaces } },
                ] } }),
            ])
            if (correos > 0 || notificaciones > 0) {
                throw new ErrorProcesoSeleccion("No puedes eliminar una vacante con notificaciones relacionadas.")
            }
            const resultado = await tx.vacante.deleteMany({ where: condicionVacante(vacante) })
            if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La vacante cambió. Recarga la página e intenta de nuevo.")
        })

        revalidarRutasVacante()
        return { success: true, message: "Vacante eliminada exitosamente" }
    } catch (error: unknown) {
        return { success: false, error: mensajeError(error) }
    }
}
