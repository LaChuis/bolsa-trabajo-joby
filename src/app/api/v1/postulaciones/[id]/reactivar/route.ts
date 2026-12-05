import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { reactivarPostulacionAction } from "@/actions/postulaciones";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/postulaciones/[id]/reactivar — Reactiva una postulación
 * cancelada dentro de la gracia original de 5 min (móvil).
 * Delega en reactivarPostulacionAction (mismas reglas web).
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const session = await getSession(request);
        if (!session?.userId) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const { id } = await context.params;
        const postulacionId = Number(id);
        if (!Number.isInteger(postulacionId) || postulacionId < 1) {
            return NextResponse.json({ error: "Identificador de postulación inválido." }, { status: 400 });
        }

        const resultado = await reactivarPostulacionAction(postulacionId);

        if ("success" in resultado && resultado.success) {
            return NextResponse.json(resultado);
        }
        return NextResponse.json(resultado, { status: 400 });
    } catch (error) {
        console.error("Error en POST /api/v1/postulaciones/[id]/reactivar:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
