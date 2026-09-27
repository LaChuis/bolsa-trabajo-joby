import { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { TipoNotificacion } from "@prisma/client";
import NotificacionesCliente from "@/components/notificaciones/NotificacionesCliente";

export const metadata: Metadata = {
    title: "Notificaciones | Joby UTCH",
    description: "Tu historial de notificaciones de la comunidad.",
};

export const dynamic = "force-dynamic";

interface Props {
    searchParams: Promise<{ tipo?: string; cursor?: string }>;
}

export default async function NotificacionesPage({ searchParams }: Props) {
    const usuario = await getUsuarioAutenticado({ incluirDetalles: false, exigirVerificado: false });
    if (!usuario) {
        redirect("/login");
    }

    const { tipo, cursor } = await searchParams;
    const tipoFiltro = tipo && Object.values(TipoNotificacion).includes(tipo as TipoNotificacion)
        ? (tipo as TipoNotificacion)
        : null;

    const limite = 20;
    const where = {
        usuarioId: usuario.id,
        ...(tipoFiltro ? { tipo: tipoFiltro } : {}),
    };

    const [notificaciones, total, noLeidas] = await Promise.all([
        prisma.notificacion.findMany({
            where,
            take: limite + 1,
            cursor: cursor ? { id: parseInt(cursor, 10) } : undefined,
            skip: cursor ? 1 : 0,
            orderBy: { createdAt: "desc" },
            include: {
                actorPerfil: {
                    select: {
                        id: true,
                        estudiante: {
                            select: {
                                nombre: true,
                                apellidoPaterno: true,
                                foto_perfil_url: true,
                            },
                        },
                        empresa: {
                            select: {
                                nombre_comercial: true,
                                logo_url: true,
                            },
                        },
                    },
                },
            },
        }),
        prisma.notificacion.count({ where: { usuarioId: usuario.id } }),
        prisma.notificacion.count({ where: { usuarioId: usuario.id, leidaAt: null } }),
    ]);

    let siguienteCursor: number | null = null;
    if (notificaciones.length > limite) {
        const next = notificaciones.pop();
        siguienteCursor = next ? next.id : null;
    }

    const notificacionesFormateadas = notificaciones.map(n => ({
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
    }));

    const filtros = [
        { tipo: null, label: "Todas" },
        { tipo: TipoNotificacion.REACCION_PUBLICACION, label: "Reacciones" },
        { tipo: TipoNotificacion.COMENTARIO_PUBLICACION, label: "Comentarios" },
        { tipo: TipoNotificacion.RESPUESTA_COMENTARIO, label: "Respuestas" },
        { tipo: TipoNotificacion.SOLICITUD_SEGUIMIENTO, label: "Solicitudes" },
        { tipo: TipoNotificacion.COMPARTO_PUBLICACION, label: "Compartidos" },
    ];

    return (
        <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
            <div className="flex items-end justify-between gap-3 flex-wrap">
                <div>
                    <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Notificaciones</h1>
                    <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                        {total} {total === 1 ? "notificación" : "notificaciones"} en total · {noLeidas} sin leer
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap border-b border-stone-200 dark:border-stone-800 pb-3">
                {filtros.map(f => {
                    const active = (f.tipo ?? "") === (tipoFiltro ?? "");
                    const href = f.tipo ? `/notificaciones?tipo=${f.tipo}` : "/notificaciones";
                    return (
                        <a
                            key={f.tipo ?? "TODAS"}
                            href={href}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                active
                                    ? "bg-teal-700 text-white shadow-sm"
                                    : "text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                            }`}
                        >
                            {f.label}
                        </a>
                    );
                })}
            </div>

            <NotificacionesCliente
                notificacionesIniciales={notificacionesFormateadas}
                siguienteCursorInicial={siguienteCursor}
                tipoFiltro={tipoFiltro}
            />
        </div>
    );
}
