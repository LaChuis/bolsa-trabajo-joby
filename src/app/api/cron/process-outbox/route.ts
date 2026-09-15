import { NextResponse } from "next/server";
import { procesarOutboxEventos } from "@/lib/notificaciones/outboxProcessor";

export async function GET(request: Request) {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization");

    // Regla H09: Autorización estricta de tareas cron
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
        return new NextResponse("No autorizado: Se requiere token CRON_SECRET válido.", { status: 401 });
    }

    try {
        const resultado = await procesarOutboxEventos(25);
        return NextResponse.json({
            ok: true,
            timestamp: new Date().toISOString(),
            ...resultado,
        });
    } catch (error: any) {
        console.error("Error en cron process-outbox:", error);
        return NextResponse.json(
            { ok: false, error: error?.message || "Error al procesar cola de notificaciones." },
            { status: 500 }
        );
    }
}
