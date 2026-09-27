import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { TipoNotificacion } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    try {
        const session = await getSession();
        if (!session?.userId) {
            return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const cursorRaw = searchParams.get("cursor");
        const tipoRaw = searchParams.get("tipo");

        const cursor = cursorRaw ? parseInt(cursorRaw, 10) : null;
        const tipoValido = tipoRaw && Object.values(TipoNotificacion).includes(tipoRaw as TipoNotificacion)
            ? (tipoRaw as TipoNotificacion)
            : null;

        const limite = 20;
        const where = {
            usuarioId: session.userId,
            ...(tipoValido ? { tipo: tipoValido } : {}),
        };

        const notificaciones = await prisma.notificacion.findMany({
            where,
            take: limite + 1,
            cursor: cursor ? { id: cursor } : undefined,
            skip: cursor ? 1 : 0,
            orderBy: { createdAt: "desc" },
            include: {
                actorPerfil: {
                    select: {
                        id: true,
                        estudiante: { select: { nombre: true, apellidoPaterno: true, foto_perfil_url: true } },
                        empresa: { select: { nombre_comercial: true, logo_url: true } },
                    },
                },
            },
        });

        let siguienteCursor: number | null = null;
        if (notificaciones.length > limite) {
            const next = notificaciones.pop();
            siguienteCursor = next ? next.id : null;
        }

        return NextResponse.json({
            ok: true,
            notificaciones: notificaciones.map(n => ({
                id: n.id,
                tipo: n.tipo,
                titulo: n.titulo,
                mensaje: n.mensaje,
                enlace: n.enlace,
                datos: n.datos,
                leidaAt: n.leidaAt?.toISOString() ?? null,
                createdAt: n.createdAt.toISOString(),
                actor: n.actorPerfil
                    ? {
                        nombre: n.actorPerfil.estudiante
                            ? `${n.actorPerfil.estudiante.nombre} ${n.actorPerfil.estudiante.apellidoPaterno}`
                            : n.actorPerfil.empresa?.nombre_comercial ?? null,
                        avatar: n.actorPerfil.estudiante?.foto_perfil_url ?? n.actorPerfil.empresa?.logo_url ?? null,
                    }
                    : null,
            })),
            siguienteCursor,
        }, {
            headers: { "Cache-Control": "private, no-cache, no-store, must-revalidate" },
        });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: "Error de servidor" }, { status: 500 });
    }
}
