import { Prisma, type RolUsuario } from "@prisma/client";
import { cuentaUtilizable } from "@/lib/auth/estadoCuenta";
import { prisma } from "@/lib/prisma";

export class ErrorProcesoSeleccion extends Error {}

// Solo callbacks con efectos de base de datos: un aborto puede ejecutar el callback de nuevo.
export async function ejecutarTransaccionSeleccion<T>(operacion: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let intento = 0; ; intento++) {
        try {
            return await prisma.$transaction(operacion, {
                isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
                maxWait: 10000,
                timeout: 20000,
            });
        } catch (error) {
            const recuperable = error instanceof Prisma.PrismaClientKnownRequestError && (
                error.code === "P2034" ||
                (error.code === "P2010" && (error.meta?.code === "40P01" || error.meta?.code === "40001"))
            );
            if (!recuperable || intento >= 2) throw error;
            await new Promise((resolve) => setTimeout(resolve, 20 * (intento + 1)));
        }
    }
}

export async function bloquearCuentaActor(tx: Prisma.TransactionClient, actor: {
    usuarioId: number;
    rol: RolUsuario;
    exigirVerificado?: boolean;
}) {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${actor.usuarioId} FOR SHARE`;
    const usuario = await tx.user.findUnique({
        where: { id: actor.usuarioId },
        select: {
            id: true, rol: true, estadoCuenta: true, deletedAt: true, verifiedAt: true,
            empresa: { select: { id: true } }, estudiante: { select: { id: true } },
            admin: { select: { id: true, esSuperAdmin: true } },
        },
    });
    // DEC-014: una cuenta desactivada o con la baja solicitada no hace operaciones (RN-CTA-10, RN-CTA-19)
    if (!usuario || usuario.rol !== actor.rol || !cuentaUtilizable(usuario.estadoCuenta, actor.exigirVerificado ?? true)) {
        throw new ErrorProcesoSeleccion("Tu cuenta ya no tiene permiso para esta operación. Inicia sesión de nuevo.");
    }
    return usuario;
}

// Orden compartido: cuenta del actor -> Empresa -> Vacante -> Postulacion -> AsignacionPlaza.
export async function bloquearVacante(tx: Prisma.TransactionClient, vacanteId: number) {
    const ruta = await tx.vacante.findUnique({ where: { id: vacanteId }, select: { empresaId: true } });
    if (!ruta) return null;
    await tx.$queryRaw`SELECT id FROM "Empresa" WHERE id = ${ruta.empresaId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Vacante" WHERE id = ${vacanteId} FOR UPDATE`;
    return tx.vacante.findUnique({ where: { id: vacanteId, empresaId: ruta.empresaId }, include: { empresa: true } });
}

export async function bloquearPostulacion(tx: Prisma.TransactionClient, postulacionId: number) {
    const ruta = await tx.postulacion.findUnique({ where: { id: postulacionId }, select: { vacanteId: true } });
    if (!ruta) return null;
    const vacante = await bloquearVacante(tx, ruta.vacanteId);
    if (!vacante) return null;
    await tx.$queryRaw`SELECT id FROM "Postulacion" WHERE id = ${postulacionId} FOR UPDATE`;
    return vacante;
}

export async function bloquearAsignacion(tx: Prisma.TransactionClient, asignacionId: number) {
    const ruta = await tx.asignacionPlaza.findUnique({
        where: { id: asignacionId }, select: { postulacionId: true },
    });
    if (!ruta) return null;
    const vacante = await bloquearPostulacion(tx, ruta.postulacionId);
    if (!vacante) return null;
    await tx.$queryRaw`SELECT id FROM "AsignacionPlaza" WHERE id = ${asignacionId} FOR UPDATE`;
    return vacante;
}

export function contarOcupacionVigente(tx: Prisma.TransactionClient, vacanteId: number, ahora: Date) {
    return tx.asignacionPlaza.count({ where: {
        vacanteId,
        OR: [{ estatus: "CONFIRMADA" }, { estatus: "RESERVADA", expiraAt: { gt: ahora } }],
    } });
}
