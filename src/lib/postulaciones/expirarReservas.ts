import { Prisma, RolUsuario, EstatusPostulacion } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { bloquearAsignacion, ejecutarTransaccionSeleccion, ErrorProcesoSeleccion } from "./transaccion";
import { nombreEstudianteOBaja } from "@/lib/cuentas/visibilidad";
import { enviarCorreosAlMomento } from "@/lib/notificaciones/envioAlMomento";

type Reserva = Prisma.AsignacionPlazaGetPayload<{ include: { postulacion: { include: {
    estudiante: true;
    vacante: { include: { empresa: { include: { usuario: { select: { id: true; correo: true } } } } } };
} } } }>;

// El llamador mantiene los bloqueos Empresa -> Vacante -> Postulacion -> AsignacionPlaza.
export async function expirarReservaEnTransaccion(tx: Prisma.TransactionClient, input: {
    asignacion: Reserva;
    vacante: { id: number; empresaId: number };
    ahora: Date;
    actor: { rol: RolUsuario; id: number | null };
}): Promise<boolean> {
    const { asignacion, vacante, ahora, actor } = input;
    const post = asignacion.postulacion;
    if (asignacion.vacanteId !== vacante.id || asignacion.postulacionId !== post.id ||
        post.vacanteId !== vacante.id || post.vacante.id !== vacante.id || post.vacante.empresaId !== vacante.empresaId) {
        throw new ErrorProcesoSeleccion("La asignacion ha cambiado. Por favor recarga la pagina.");
    }
    if (asignacion.estatus !== "RESERVADA" || post.estatus !== EstatusPostulacion.ACEPTADA || asignacion.expiraAt > ahora) return false;
    const cambio = await tx.asignacionPlaza.updateMany({
        where: { id: asignacion.id, version: asignacion.version, estatus: "RESERVADA", vacanteId: vacante.id, postulacionId: post.id, expiraAt: { equals: asignacion.expiraAt, lte: ahora } },
        data: { estatus: "VENCIDA", version: { increment: 1 } },
    });
    if (cambio.count !== 1) throw new ErrorProcesoSeleccion("La asignacion ha cambiado. Por favor recarga la pagina.");
    const cambioPost = await tx.postulacion.updateMany({
        where: { id: post.id, version: post.version, estatus: EstatusPostulacion.ACEPTADA, estudianteId: post.estudianteId, vacanteId: vacante.id },
        data: { version: { increment: 1 } },
    });
    if (cambioPost.count !== 1) throw new ErrorProcesoSeleccion("La candidatura ha cambiado. Por favor recarga la pagina.");
    const mensaje = actor.rol === RolUsuario.ADMIN && actor.id === null
        ? "El plazo de la oferta de plaza ha expirado automaticamente."
        : "El plazo de la oferta de plaza ha expirado.";
    await tx.postulacionEvento.create({ data: {
        postulacionId: post.id, secuencia: post.version + 1, tipo: "PLAZA_VENCIDA",
        actorRol: actor.rol, actorId: actor.id,
        estatusAnterior: post.estatus, estatusNuevo: post.estatus, mensajePublico: mensaje, autorMensaje: "JOBY",
    } });
    const empresa = post.vacante.empresa;
    const titulo = "Oferta vencida - Plaza liberada";
    const aviso = `${nombreEstudianteOBaja(post.estudiante)}: ${mensaje} Vacante: "${post.vacante.titulo}".`;
    await tx.notificacion.create({ data: { usuarioId: empresa.usuario.id, titulo, mensaje: aviso, enlace: "/empresa/vacantes", tipo: "GENERAL" } });
    await tx.$executeRaw`
        INSERT INTO "BandejaEstado" ("usuarioId", "revision", "updatedAt")
        VALUES (${empresa.usuario.id}, 1, NOW())
        ON CONFLICT ("usuarioId")
        DO UPDATE SET "revision" = "BandejaEstado"."revision" + 1, "updatedAt" = NOW()
    `;
    await tx.outboxEvento.create({ data: {
        tipo: "CAMBIO_ESTATUS", postulacionId: post.id,
        destinatarioEmail: empresa.usuario.correo, destinatarioNombre: empresa.nombre_comercial,
        asunto: `${titulo} - ${post.vacante.titulo}`, titulo, mensaje: aviso,
        enlace: "/empresa/vacantes", enlaceTexto: "Ir al Panel de Empresa", tipoColor: "INFO",
        claveDeduplicacion: `plaza-vencida:${asignacion.id}:${asignacion.version + 1}`,
        notBefore: ahora, estado: "PENDIENTE",
    } });
    enviarCorreosAlMomento();
    return true;
}

// Solo para cron autenticado: no es una Server Action ni requiere sesion de usuario.
export async function expirarReservasVencidas(limite = 25): Promise<{ expiradas: number; omitidas: number; errores: number }> {
    const take = Number.isFinite(limite) ? Math.max(1, Math.min(100, Math.trunc(limite))) : 25;
    const rutas = await prisma.asignacionPlaza.findMany({
        where: { estatus: "RESERVADA", expiraAt: { lte: new Date() } },
        select: { id: true }, take, orderBy: [{ expiraAt: "asc" }, { id: "asc" }],
    });
    const resultado = { expiradas: 0, omitidas: 0, errores: 0 };
    for (const ruta of rutas) {
        try {
            const cambio = await ejecutarTransaccionSeleccion(async (tx) => {
                const vacante = await bloquearAsignacion(tx, ruta.id);
                if (!vacante) return false;
                const asignacion = await tx.asignacionPlaza.findUnique({
                    where: { id: ruta.id },
                    include: { postulacion: { include: {
                        estudiante: true,
                        vacante: { include: { empresa: { include: { usuario: { select: { id: true, correo: true } } } } } },
                    } } },
                });
                if (!asignacion) return false;
                return expirarReservaEnTransaccion(tx, { asignacion, vacante, ahora: new Date(), actor: { rol: RolUsuario.ADMIN, id: null } });
            });
            if (cambio) resultado.expiradas++;
            else resultado.omitidas++;
        } catch (error) {
            resultado.errores++;
            console.error("Error al expirar reserva de plaza:", ruta.id, error);
        }
    }
    return resultado;
}
