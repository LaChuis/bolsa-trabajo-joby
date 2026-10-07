import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ejecutarTransaccionSeleccion } from "@/lib/postulaciones/transaccion";
import { bloquearCuentaCascada, bloquearCascadasCuenta, omitirOutboxCuenta } from "@/lib/postulaciones/cascadasCuenta";

export async function GET(request: Request) {
  // Validación estricta de autorización para evitar ejecuciones no autorizadas (Regla H09)
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new NextResponse("No autorizado: Se requiere token de cron válido.", { status: 401 });
  }

  try {
    const ahora = new Date();
    
    // Buscar los usuarios cuya fecha límite de eliminación ya expiró
    const usuariosParaEliminar = await prisma.user.findMany({
      where: {
        scheduledDeletionAt: {
          lte: ahora,
        },
      },
    });

    if (usuariosParaEliminar.length === 0) {
      return NextResponse.json({
        message: "No hay cuentas expiradas para limpiar.",
        deletedCount: 0,
      });
    }

    const idsParaEliminar: number[] = [];
    for (const candidato of usuariosParaEliminar) {
      const eliminado = await ejecutarTransaccionSeleccion(async (tx) => {
        const actual = await bloquearCuentaCascada(tx, candidato.id);
        const ahoraActual = new Date();
        if (!actual?.scheduledDeletionAt || actual.scheduledDeletionAt > ahoraActual ||
            actual.scheduledDeletionAt.getTime() !== candidato.scheduledDeletionAt?.getTime() ||
            actual.updatedAt.getTime() !== candidato.updatedAt.getTime()) return false;
        const ids = await bloquearCascadasCuenta(tx, candidato.id);
        await omitirOutboxCuenta(tx, ids);
        const resultado = await tx.user.deleteMany({ where: {
          id: candidato.id,
          updatedAt: candidato.updatedAt,
          scheduledDeletionAt: { equals: candidato.scheduledDeletionAt, lte: new Date() },
        } });
        if (resultado.count !== 1) throw new Error("La cuenta cambió durante la limpieza.");
        return true;
      });
      if (eliminado) idsParaEliminar.push(candidato.id);
    }

    return NextResponse.json({
      message: `Limpieza de cuentas completada exitosamente.`,
      deletedCount: idsParaEliminar.length,
      deletedUserIds: idsParaEliminar,
    });
  } catch (error) {
    console.error("Error en cron cleanup-users:", error);
    return NextResponse.json(
      { error: "Error interno al ejecutar la limpieza de usuarios." },
      { status: 500 }
    );
  }
}
