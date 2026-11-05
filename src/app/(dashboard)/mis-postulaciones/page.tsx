import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
    Briefcase,
    Sparkles,
    Search,
    ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import PostulacionCard from "./PostulacionCard";
import { EstatusPostulacion, EstatusVacante } from "@prisma/client";
import { postulacionesVisibles } from "@/lib/reglasPostulacion";
import { SELECT_EMPRESA_HISTORIAL, empresaEnHistorial } from "@/lib/cuentas/empresaEnHistorial";
import {
    FILTROS_POSTULACIONES,
    FiltroPostulaciones,
    esFiltroPostulacionesValido,
    getFiltroPostulacionDef,
    prioridadOrdenEstatus,
} from "@/lib/vacanteEstatus";
import {
    JobyCard,
    JobyBadge,
    JobyEmptyState,
    JobyButton,
} from "@/components/joby";

const POSTULACIONES_POR_PAGINA = 20;

export default async function MisPostulacionesPage(props: {
    searchParams?: Promise<{ cursor?: string; filtro?: string }> | { cursor?: string; filtro?: string };
}) {
    const session = await getSession();
    if (!session) redirect("/login");

    const resolvedSearchParams = await props.searchParams;
    const cursorRaw = typeof resolvedSearchParams?.cursor === "string" ? resolvedSearchParams.cursor : "";
    const cursorNum = cursorRaw ? Number(cursorRaw) : null;
    const filtroRaw = typeof resolvedSearchParams?.filtro === "string" ? resolvedSearchParams.filtro : "TODAS";
    const filtroActivo: FiltroPostulaciones = esFiltroPostulacionesValido(filtroRaw)
        ? filtroRaw
        : "TODAS";
    const filtroDef = getFiltroPostulacionDef(filtroActivo);

    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { estudiante: { select: { id: true } } }
    });

    if (!usuario?.estudiante) redirect("/");

    const estudianteId = usuario.estudiante.id;

    // Paginación cursor: traer POSTULACIONES_POR_PAGINA + 1 para detectar "hay más".
    const postulacionesCrudas = await prisma.postulacion.findMany({
        where: { estudianteId },
        take: POSTULACIONES_POR_PAGINA + 1,
        ...(cursorNum ? { cursor: { id: cursorNum }, skip: 1 } : {}),
        orderBy: { createdAt: "desc" },
        // RN-GEN-05: la copia de la vacante trae el nombre real de la empresa y la tarjeta no la usa
        omit: { vacante_snapshot: true },
        include: {
            vacante: {
                include: { empresa: { select: SELECT_EMPRESA_HISTORIAL } }
            },
            asignacionPlaza: true,
            solicitudesContacto: {
                where: { estatus: "PENDIENTE" }
            },
            eventos: {
                orderBy: { createdAt: "desc" },
                take: 3
            }
        }
    });

    // Conteo global por estatus para los stat-cards del hero
    // (sobre TODAS las postulaciones del estudiante, no solo la página actual).
    const conteoPorEstatus = await prisma.postulacion.groupBy({
        by: ["estatus"],
        where: { estudianteId },
        _count: { _all: true },
    });
    const conteos: Record<string, number> = {};
    for (const c of conteoPorEstatus) conteos[c.estatus] = c._count._all;

    const ahora = new Date();
    const postulacionesVisiblesCrudas = postulacionesCrudas.filter((p) =>
        postulacionesVisibles(
            {
                estatus: p.estatus as typeof p.estatus,
                canceladaAt: p.canceladaAt,
                resueltaAt: p.resueltaAt,
                createdAt: p.createdAt,
            },
            ahora,
        ),
    );

    // Aplicar filtro consolidado (TODAS / EN_PROCESO / ACEPTADA / RECHAZADA / CANCELADA).
    const postulacionesFiltradas = filtroDef.estatus.length === 0
        ? postulacionesVisiblesCrudas
        : postulacionesVisiblesCrudas.filter((p) =>
            filtroDef.estatus.includes(p.estatus as EstatusPostulacion)
        );

    const hayMas = postulacionesFiltradas.length > POSTULACIONES_POR_PAGINA;
    const visibles = hayMas ? postulacionesFiltradas.slice(0, POSTULACIONES_POR_PAGINA) : postulacionesFiltradas;
    const siguienteCursor = hayMas ? visibles[visibles.length - 1].id : null;

    const postulaciones = [...visibles].sort((a, b) => {
        const pa = prioridadOrdenEstatus(a.vacante.estatus as EstatusVacante)
        const pb = prioridadOrdenEstatus(b.vacante.estatus as EstatusVacante)
        if (pa !== pb) return pa - pb
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    }).map((p) => {
        // RN-GEN-05: una empresa que ya no se muestra aparece como "Usuario no disponible", sin logo, y su
        // invitación de chat ya no se anuncia (en /mensajes tampoco aparece).
        const empresa = empresaEnHistorial(p.vacante.empresa);
        return {
            ...p,
            vacante: { ...p.vacante, empresa },
            solicitudesContacto: empresa.disponible ? p.solicitudesContacto : [],
        };
    });

    // Conteos por estatus (para los chips de filtro).
    const enProceso =
        (conteos[EstatusPostulacion.ENVIADA] ?? 0) +
        (conteos[EstatusPostulacion.VISTA] ?? 0) +
        (conteos[EstatusPostulacion.EN_REVISION] ?? 0);
    const seleccionadas = conteos[EstatusPostulacion.ACEPTADA] ?? 0;
    const rechazadas = conteos[EstatusPostulacion.RECHAZADA] ?? 0;
    const canceladas = conteos[EstatusPostulacion.CANCELADA] ?? 0;
    const total = enProceso + seleccionadas + rechazadas + canceladas;

    const conteosPorFiltro: Record<FiltroPostulaciones, number> = {
        TODAS: total,
        EN_PROCESO: enProceso,
        ACEPTADA: seleccionadas,
        RECHAZADA: rechazadas,
        CANCELADA: canceladas,
    };

    const buildHref = (filtro: FiltroPostulaciones, cursor?: number | null) => {
        const params = new URLSearchParams();
        if (filtro !== "TODAS") params.set("filtro", filtro);
        if (cursor != null) params.set("cursor", String(cursor));
        const qs = params.toString();
        return qs ? `/mis-postulaciones?${qs}` : "/mis-postulaciones";
    };

    return (
        <div className="space-y-6 sm:space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* ============= HERO ============= */}
            <JobyCard
                variant="default"
                padding="none"
                className="overflow-hidden border-border joby-hero-gradient"
            >
                <div className="relative p-6 sm:p-8 lg:p-10">
                    <div className="flex items-start gap-4">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 bg-primary/10 dark:bg-primary/15 rounded-2xl flex items-center justify-center shadow-lg shadow-primary/10 shrink-0">
                            <Briefcase className="w-7 h-7 sm:w-8 sm:h-8 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <JobyBadge tone="primary" icon={<Sparkles className="w-3.5 h-3.5" />}>
                                Panel de seguimiento
                            </JobyBadge>
                            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tighter mt-2">
                                Mis Postulaciones
                            </h1>
                            <p className="text-muted-foreground mt-2 max-w-2xl text-sm sm:text-base font-medium">
                                Gestiona tus <span className="text-foreground font-bold">{total}</span> aplicaciones
                                en tiempo real. Tienes <span className="text-primary font-bold">5 minutos de gracia</span> para
                                hacer ajustes después de postularte.
                            </p>
                        </div>
                    </div>

                    </div>
            </JobyCard>

            {/* ============= PILLS DE FILTRO ============= */}
            <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest pr-1 shrink-0">
                    Filtrar
                </span>
                {FILTROS_POSTULACIONES.map((f) => {
                    const activo = f.id === filtroActivo;
                    const count = conteosPorFiltro[f.id];
                    return (
                        <Link
                            key={f.id}
                            href={buildHref(f.id)}
                            scroll={false}
                            className={cn(
                                "px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap",
                                "flex items-center gap-2 shrink-0",
                                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                                activo
                                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                                    : "bg-card text-muted-foreground border border-border hover:border-primary/40 hover:bg-primary/[0.04]"
                            )}
                            aria-current={activo ? "page" : undefined}
                        >
                            {f.nombre}
                            <span
                                className={cn(
                                    "text-[10px] px-1.5 py-0.5 rounded-full font-black tabular-nums leading-none",
                                    activo
                                        ? "bg-white/20 text-primary-foreground"
                                        : "bg-muted text-muted-foreground"
                                )}
                            >
                                {count}
                            </span>
                        </Link>
                    );
                })}
            </div>

            {/* ============= LISTA ============= */}
            {postulaciones.length === 0 ? (
                <JobyEmptyState
                    tone="primary"
                    icon={<Search className="w-7 h-7" />}
                    title={
                        filtroActivo === "TODAS"
                            ? "Aún no has postulado a ninguna vacante"
                            : `No tienes postulaciones en “${filtroDef.nombre}”`
                    }
                    description={
                        filtroActivo === "TODAS"
                            ? "Explora las vacantes disponibles y comienza tu historial profesional en la UT Chetumal."
                            : "Cambia de filtro o postula a una nueva vacante para ver más resultados."
                    }
                    action={
                        filtroActivo === "TODAS" ? (
                            <JobyButton
                                variant="gradient"
                                size="lg"
                                rightIcon={<ArrowRight className="w-4 h-4" />}
                            >
                                <Link href="/inicio" className="text-inherit">
                                    Explorar Vacantes
                                </Link>
                            </JobyButton>
                        ) : (
                            <JobyButton variant="outline" size="default">
                                <Link href="/mis-postulaciones" className="text-inherit">
                                    Ver todas
                                </Link>
                            </JobyButton>
                        )
                    }
                />
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-5 sm:gap-6">
                        {postulaciones.map((p, idx) => (
                            <PostulacionCard
                                key={p.id}
                                postulacion={p}
                                index={idx}
                            />
                        ))}
                    </div>

                    {hayMas && siguienteCursor !== null && (
                        <div className="flex justify-center pt-2">
                            <Link
                                href={buildHref(filtroActivo, siguienteCursor)}
                                className={cn(
                                    "px-8 py-3 rounded-2xl text-sm font-bold transition-all",
                                    "bg-card border border-border hover:border-primary/40 hover:bg-primary/[0.04]",
                                    "text-foreground hover:text-primary",
                                    "shadow-sm hover:shadow-md"
                                )}
                            >
                                Cargar más postulaciones
                            </Link>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}