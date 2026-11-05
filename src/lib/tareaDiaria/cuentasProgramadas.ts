import { Prisma, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { inicioDelDiaEnChetumal, type FechaCalendario } from "@/lib/fechasChetumal";
import { bloquearCascadasCuenta, bloquearCuentaCascada, omitirOutboxCuenta } from "@/lib/postulaciones/cascadasCuenta";
import { ErrorProcesoSeleccion, ejecutarTransaccionSeleccion } from "@/lib/postulaciones/transaccion";
import { recorrerPorLotes, type ContextoTrabajo, type ResultadoElemento } from "./lotes";

type CuentaProgramada = Pick<User, "id" | "scheduledDeletionAt" | "updatedAt">;

/**
 * HZ-89 (PM, 2026-11-05): el aviso de la baja dice "tienes hasta el día X", así que la cuenta se borra en
 * la corrida del día siguiente: se borra una baja programada antes de que empiece hoy en Chetumal (DEC-061).
 */
export function corteCuentasProgramadas(hoy: FechaCalendario): Date {
    return inicioDelDiaEnChetumal(hoy);
}

/**
 * RN-CTA-19 (DEC-010): se borran la cuenta, el perfil, el CV y las fotos (los archivos viven en la base).
 * RN-CTA-12 (DEC-009): sus postulaciones se conservan sin datos personales, sin copia del perfil ni CV, y
 * la empresa las ve como "Estudiante dado de baja". Sus conversaciones, mensajes, publicaciones,
 * comentarios y reportes se conservan sin autor (PM, 2026-11-05); sus documentos compartidos se borran.
 */
/**
 * Deja sin autor, en instrucciones aparte y antes de borrar la cuenta, lo que se conserva del estudiante.
 * Si se dejara a la cascada, PostgreSQL pondría en null dos llaves de la misma fila (un mensaje tiene
 * emisor usuario y emisor perfil) en una sola instrucción y rechaza el borrado (`Mensaje_*_fkey`). Los
 * `SET NULL` del esquema quedan de respaldo.
 */
async function conservarSinAutor(tx: Prisma.TransactionClient, usuarioId: number) {
    const perfil = await tx.perfilComunidad.findFirst({ where: { estudiante: { usuarioId } }, select: { id: true } });
    const perfilId = perfil?.id ?? null;
    const porUsuarioOPerfil = <U extends string, P extends string>(campoUsuario: U, campoPerfil: P) => ({
        OR: [{ [campoUsuario]: usuarioId }, ...(perfilId ? [{ [campoPerfil]: perfilId }] : [])],
    }) as { OR: Array<Record<U | P, number>> };

    if (perfilId) {
        // Sus documentos se borran (RN-CTA-19); los mensajes que los mostraban se quedan sin documento
        await tx.permisoDocumento.deleteMany({ where: { OR: [{ otorgadoPorPerfilId: perfilId }, { beneficiarioPerfilId: perfilId }] } });
        await tx.reporte.updateMany({ where: { perfilReportadoId: perfilId }, data: { perfilReportadoId: null } });
        await tx.solicitudContacto.updateMany({ where: { emisorPerfilId: perfilId }, data: { emisorPerfilId: null } });
        await tx.solicitudContacto.updateMany({ where: { receptorPerfilId: perfilId }, data: { receptorPerfilId: null } });
    }
    await tx.mensaje.updateMany({ where: porUsuarioOPerfil("emisorUsuarioId", "emisorPerfilId"), data: { emisorUsuarioId: null, emisorPerfilId: null } });
    await tx.comentarioPublicacion.updateMany({ where: porUsuarioOPerfil("autorUsuarioId", "autorPerfilId"), data: { autorUsuarioId: null, autorPerfilId: null } });
    await tx.publicacion.updateMany({ where: porUsuarioOPerfil("creadoPorUsuarioId", "autorPerfilId"), data: { creadoPorUsuarioId: null, autorPerfilId: null } });
    await tx.publicacionGrupoCarrera.updateMany({ where: porUsuarioOPerfil("autorUsuarioId", "autorPerfilId"), data: { autorUsuarioId: null, autorPerfilId: null } });
    await tx.reporte.updateMany({ where: porUsuarioOPerfil("denuncianteUsuarioId", "denunciantePerfilId"), data: { denuncianteUsuarioId: null, denunciantePerfilId: null } });
}

async function borrarCuentaProgramada(candidato: CuentaProgramada, corte: Date): Promise<ResultadoElemento> {
    const borrada = await ejecutarTransaccionSeleccion(async (tx) => {
        const actual = await bloquearCuentaCascada(tx, candidato.id);
        // DEC-014: solo se borra una baja solicitada; desactivar la cuenta cancela el borrado (DEC-011)
        if (!actual?.scheduledDeletionAt || actual.estadoCuenta !== "BAJA_SOLICITADA" || actual.scheduledDeletionAt >= corte ||
            actual.scheduledDeletionAt.getTime() !== candidato.scheduledDeletionAt?.getTime() ||
            actual.updatedAt.getTime() !== candidato.updatedAt.getTime()) return false;
        const postulaciones = await bloquearCascadasCuenta(tx, candidato.id);
        await omitirOutboxCuenta(tx, postulaciones);
        await tx.postulacion.updateMany({
            where: { estudiante: { usuarioId: candidato.id } },
            data: { cv_url_snapshot: null, perfil_snapshot: Prisma.DbNull },
        });
        await conservarSinAutor(tx, candidato.id);
        const resultado = await tx.user.deleteMany({ where: {
            id: candidato.id,
            estadoCuenta: "BAJA_SOLICITADA",
            updatedAt: candidato.updatedAt,
            scheduledDeletionAt: { equals: candidato.scheduledDeletionAt, lt: corte },
        } });
        if (resultado.count !== 1) throw new ErrorProcesoSeleccion("La cuenta cambió durante la limpieza.");
        return true;
    });
    return borrada ? "procesado" : "omitido";
}

/** DEC-010: borra las cuentas cuya baja programada ya llegó. Una cuenta que falla no detiene a las demás. */
export async function borrarCuentasProgramadas({ hoy, presupuesto }: ContextoTrabajo) {
    const corte = corteCuentasProgramadas(hoy);
    return recorrerPorLotes({
        trabajo: "cuentasProgramadas",
        presupuesto,
        buscarLote: (despuesDeId, tamano) => prisma.user.findMany({
            where: { id: { gt: despuesDeId }, estadoCuenta: "BAJA_SOLICITADA", scheduledDeletionAt: { lt: corte } },
            select: { id: true, scheduledDeletionAt: true, updatedAt: true },
            orderBy: { id: "asc" },
            take: tamano,
        }),
        procesar: (candidato) => borrarCuentaProgramada(candidato, corte),
    });
}
