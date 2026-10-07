import { NextResponse } from "next/server";
import { procesarOutboxEventos } from "@/lib/notificaciones/outboxProcessor";
import { procesarLoteCierreVacante } from "@/lib/trabajos/procesarCierreVacante";
import { expirarReservasVencidas } from "@/lib/postulaciones/expirarReservas";

export async function GET(request: Request) {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization");

    // Regla H09: Autorización estricta de tareas cron
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("No autorizado: Se requiere token CRON_SECRET válido.", { status: 401 });
    }

    try {
        // Las colas son independientes: un cierre fallido no debe impedir los avisos pendientes.
        const [cierres, outbox, reservas] = await Promise.allSettled([
            procesarLoteCierreVacante(25),
            procesarOutboxEventos(25),
            expirarReservasVencidas(25),
        ]);
        if (cierres.status === "rejected") console.error("Error en cola de cierres:", cierres.reason);
        if (outbox.status === "rejected") console.error("Error en cola de notificaciones:", outbox.reason);
        if (reservas.status === "rejected") console.error("Error en expiración de reservas:", reservas.reason);
        const ok = cierres.status === "fulfilled" && !cierres.value.error && outbox.status === "fulfilled" &&
            reservas.status === "fulfilled" && reservas.value.errores === 0;
        return NextResponse.json({
            ok,
            timestamp: new Date().toISOString(),
            cierres: cierres.status === "fulfilled" ? cierres.value : { error: "No se pudo procesar el cierre." },
            reservas: reservas.status === "fulfilled" ? reservas.value : { error: "No se pudo procesar la expiración de reservas." },
            ...(outbox.status === "fulfilled" ? outbox.value : { error: "No se pudo procesar la cola de notificaciones." }),
        }, { status: ok ? 200 : 500 });
    } catch (error: unknown) {
        console.error("Error en cron process-outbox:", error);
        return NextResponse.json(
            { ok: false, error: "Error al procesar cola de notificaciones." },
            { status: 500 }
        );
    }
}
