import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { inicioDelDiaEnChetumal, sumarDias, type FechaCalendario } from "@/lib/fechasChetumal";
import { bloquearCascadasCuenta, bloquearCuentaCascada, omitirOutboxCuenta } from "@/lib/postulaciones/cascadasCuenta";
import { ErrorProcesoSeleccion, ejecutarTransaccionSeleccion } from "@/lib/postulaciones/transaccion";
import { recorrerPorLotes, type ContextoTrabajo, type ResultadoElemento } from "./lotes";

type CuentaProgramada = Pick<User, "id" | "scheduledDeletionAt" | "updatedAt">;

/** Una baja programada antes de este instante cae hoy o antes en Chetumal (DEC-061). */
export function corteCuentasProgramadas(hoy: FechaCalendario): Date {
    return inicioDelDiaEnChetumal(sumarDias(hoy, 1));
}

// Mismo borrado que hacía /api/cron/cleanup-users; qué se borra lo corrige KAN-34.
async function borrarCuentaProgramada(candidato: CuentaProgramada, corte: Date): Promise<ResultadoElemento> {
    const borrada = await ejecutarTransaccionSeleccion(async (tx) => {
        const actual = await bloquearCuentaCascada(tx, candidato.id);
        // DEC-014: solo se borra una baja solicitada; desactivar la cuenta cancela el borrado (DEC-011)
        if (!actual?.scheduledDeletionAt || actual.estadoCuenta !== "BAJA_SOLICITADA" || actual.scheduledDeletionAt >= corte ||
            actual.scheduledDeletionAt.getTime() !== candidato.scheduledDeletionAt?.getTime() ||
            actual.updatedAt.getTime() !== candidato.updatedAt.getTime()) return false;
        const postulaciones = await bloquearCascadasCuenta(tx, candidato.id);
        await omitirOutboxCuenta(tx, postulaciones);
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
