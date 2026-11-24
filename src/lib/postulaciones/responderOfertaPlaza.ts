import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { RolUsuario, EstatusVacante, EstatusPostulacion } from "@prisma/client";
import { bloquearCuentaActor, bloquearAsignacion, contarOcupacionVigente, ejecutarTransaccionSeleccion, ErrorProcesoSeleccion } from "./transaccion";
import { expirarReservaEnTransaccion } from "./expirarReservas";
import { nombreEstudianteOBaja } from "@/lib/cuentas/visibilidad";
import { enviarCorreosAlMomento } from "@/lib/notificaciones/envioAlMomento";
import { estaEncendido } from "@/lib/interruptores";

export interface ResponderOfertaInput {
    asignacionId: number;
    versionEsperada?: number;
    motivoDeclinacion?: string;
}

export interface ResponderOfertaResultado {
    success: boolean;
    error?: string;
    message?: string;
}

export async function confirmarOfertaPlazaService(input: ResponderOfertaInput): Promise<ResponderOfertaResultado> {
    return responderOferta(input, true);
}

export async function declinarOfertaPlazaService(input: ResponderOfertaInput): Promise<ResponderOfertaResultado> {
    return responderOferta(input, false);
}

async function responderOferta(input: ResponderOfertaInput, confirmar: boolean): Promise<ResponderOfertaResultado> {
    try {
        const usuario = await getUsuarioAutenticado({ rolesPermitidos: [RolUsuario.ESTUDIANTE] });
        if (!usuario?.estudiante) return { success: false, error: "No autorizado: Se requiere cuenta de estudiante activa." };

        return await ejecutarTransaccionSeleccion(async (tx) => {
            const actor = await bloquearCuentaActor(tx, { usuarioId: usuario.id, rol: RolUsuario.ESTUDIANTE });
            const vacante = await bloquearAsignacion(tx, input.asignacionId);
            if (!vacante) throw new ErrorProcesoSeleccion("Asignación de plaza no encontrada.");
            const asignacion = await tx.asignacionPlaza.findUnique({
                where: { id: input.asignacionId },
                include: { postulacion: { include: {
                    estudiante: true,
                    vacante: { include: { empresa: { include: { usuario: { select: { id: true, correo: true } } } } } },
                } } },
            });
            const ahora = new Date();
            if (!asignacion) throw new ErrorProcesoSeleccion("Asignación de plaza no encontrada.");
            const post = asignacion.postulacion;
            if (!actor.estudiante || post.estudianteId !== actor.estudiante.id) {
                throw new ErrorProcesoSeleccion("Acceso denegado: Esta asignación pertenece a otro estudiante.");
            }
            if (asignacion.vacanteId !== vacante.id || post.vacanteId !== vacante.id || post.vacante.empresaId !== vacante.empresaId) {
                throw new ErrorProcesoSeleccion("La asignación ha cambiado. Por favor recarga la página.");
            }
            if (input.versionEsperada !== undefined && asignacion.version !== input.versionEsperada) {
                throw new ErrorProcesoSeleccion("La asignación ha cambiado. Por favor recarga la página.");
            }
            if (asignacion.estatus !== "RESERVADA" || post.estatus !== EstatusPostulacion.ACEPTADA) {
                throw new ErrorProcesoSeleccion("La oferta ya no está reservada para una candidatura aceptada.");
            }

            const vencida = asignacion.expiraAt <= ahora;
            if (vencida) {
                await expirarReservaEnTransaccion(tx, { asignacion, vacante, ahora, actor: { rol: RolUsuario.ESTUDIANTE, id: actor.id } });
                // El vencimiento se confirma aunque la respuesta de negocio sea negativa.
                return { success: false, error: "El plazo límite para responder esta oferta ha expirado." };
            }
            if (confirmar) {
                // La reserva actual ya ocupa una plaza; confirmar no agrega otra.
                const ocupadas = await contarOcupacionVigente(tx, vacante.id, ahora);
                if (ocupadas > vacante.numPosiciones) throw new ErrorProcesoSeleccion("La capacidad de esta vacante ha cambiado. Contacta a la empresa.");
            }
            const estatusNuevo = confirmar ? "CONFIRMADA" : "DECLINADA";
            const cambio = await tx.asignacionPlaza.updateMany({
                where: {
                    id: asignacion.id, version: input.versionEsperada ?? asignacion.version,
                    estatus: "RESERVADA", vacanteId: vacante.id, postulacionId: post.id,
                    expiraAt: { gt: ahora },
                },
                data: { estatus: estatusNuevo, version: { increment: 1 }, respondidaAt: ahora },
            });
            if (cambio.count !== 1) throw new ErrorProcesoSeleccion("La asignación ha cambiado. Por favor recarga la página.");
            const cambioPost = await tx.postulacion.updateMany({
                where: { id: post.id, version: post.version, estatus: EstatusPostulacion.ACEPTADA, estudianteId: actor.estudiante.id, vacanteId: vacante.id },
                data: { version: { increment: 1 } },
            });
            if (cambioPost.count !== 1) throw new ErrorProcesoSeleccion("La candidatura ha cambiado. Por favor recarga la página.");
            const postActualizada = await tx.postulacion.findUniqueOrThrow({ where: { id: post.id } });
            const asignacionActualizada = await tx.asignacionPlaza.findUniqueOrThrow({ where: { id: asignacion.id } });
            const mensaje = confirmar
                ? "El estudiante ha confirmado la oferta de plaza."
                : input.motivoDeclinacion ? `El estudiante declinó la oferta. Motivo: ${input.motivoDeclinacion}` : "El estudiante declinó amablemente la oferta de plaza.";
            await tx.postulacionEvento.create({ data: {
                postulacionId: post.id, secuencia: postActualizada.version,
                tipo: confirmar ? "ACEPTADA" : "RECHAZADA",
                actorRol: RolUsuario.ESTUDIANTE, actorId: actor.id,
                estatusAnterior: post.estatus, estatusNuevo: postActualizada.estatus, mensajePublico: mensaje, autorMensaje: "ESTUDIANTE",
            } });

            const empresa = post.vacante.empresa;
            const estudianteNombre = nombreEstudianteOBaja(post.estudiante);
            const titulo = confirmar ? "¡Plaza confirmada por el candidato!" : "Oferta declinada - Plaza liberada";
            await tx.notificacion.create({ data: {
                usuarioId: empresa.usuario.id, titulo,
                mensaje: `${estudianteNombre}: ${mensaje} Vacante: "${post.vacante.titulo}".`,
                enlace: "/empresa/vacantes", tipo: "GENERAL",
            } });
            await tx.$executeRaw`
                INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
                VALUES (${empresa.usuario.id}, 1, NOW())
                ON CONFLICT ("usuarioId")
                DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
            `;
            const prefijo = confirmar ? "plaza-confirmada" : "plaza-declinada";
            await tx.outboxEvento.create({ data: {
                tipo: "CAMBIO_ESTATUS", postulacionId: post.id,
                destinatarioEmail: empresa.usuario.correo, destinatarioNombre: empresa.nombre_comercial,
                asunto: `${titulo} - ${post.vacante.titulo}`, titulo,
                mensaje: `${estudianteNombre}: ${mensaje} Vacante: "${post.vacante.titulo}".`,
                // Con el chat apagado (RN-GEN-01), «Mensajes» no existe
                enlace: confirmar && estaEncendido("chat") ? "/empresa/mensajes" : "/empresa/vacantes",
                enlaceTexto: "Ir al Panel de Empresa", tipoColor: confirmar ? "SUCCESS" : "INFO",
                claveDeduplicacion: `${prefijo}:${asignacion.id}:${asignacionActualizada.version}`,
                notBefore: ahora, estado: "PENDIENTE",
            } });
            enviarCorreosAlMomento();

            if (confirmar) {
                const confirmadas = await tx.asignacionPlaza.count({ where: { vacanteId: vacante.id, estatus: "CONFIRMADA" } });
                if (confirmadas >= vacante.numPosiciones && vacante.procesoConcluidoAt === null && vacante.causaConclusion === null) {
                    const cierre = await tx.vacante.updateMany({
                        where: { id: vacante.id, procesoConcluidoAt: null, causaConclusion: null },
                        data: { estatus: EstatusVacante.CERRADA, procesoConcluidoAt: ahora, causaConclusion: "CUPO_CUBIERTO", cerrada_en: ahora },
                    });
                    if (cierre.count === 1) await tx.trabajoCierre.create({ data: { vacanteId: vacante.id, estado: "PENDIENTE", version: 1 } });
                }
            }
            return { success: true, message: confirmar
                ? "¡Has confirmado tu plaza con éxito! La empresa ha sido notificada para coordinar la incorporación."
                : "Has declinado la oferta. La plaza ha sido liberada para que la empresa pueda asignar a otro aspirante." };
        });
    } catch (error) {
        if (error instanceof ErrorProcesoSeleccion) return { success: false, error: error.message };
        console.error("Error al responder la oferta de plaza:", error);
        return { success: false, error: "Error al procesar la respuesta a la oferta de plaza." };
    }
}
