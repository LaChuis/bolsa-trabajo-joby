import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/cv — Recupera el CV del estudiante (móvil).
 * Devuelve el `cv_url` (data:application/pdf;base64,…) guardado en el perfil,
 * más un resumen del perfil para decidir si conviene regenerar.
 */
export async function GET(request: Request) {
    try {
        const session = await getSession(request);
        if (!session?.userId) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
                id: true,
                rol: true,
                activo: true,
                deletedAt: true,
                estudiante: {
                    select: {
                        id: true,
                        cv_url: true,
                        bio: true,
                        habilidades: true,
                        idiomas: true,
                    },
                },
            },
        });

        if (!usuario || !usuario.activo || usuario.deletedAt || usuario.rol !== "ESTUDIANTE" || !usuario.estudiante) {
            return NextResponse.json({ error: "No autorizado" }, { status: 403 });
        }

        const est = usuario.estudiante;

        return NextResponse.json({
            success: true,
            data: {
                tieneCV: !!est.cv_url,
                // Data URL base64 del PDF (puede ser pesada: ~MBs). La app debe descargarla una vez y cachearla.
                cv_url: est.cv_url,
                perfil: {
                    tieneBio: !!est.bio?.trim(),
                    numHabilidades: est.habilidades?.length ?? 0,
                    numIdiomas: est.idiomas?.length ?? 0,
                },
            },
        });
    } catch (error) {
        console.error("Error en GET /api/v1/cv:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
