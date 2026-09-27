"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, X, Sparkles } from "lucide-react";
import { JobyBadge } from "@/components/joby";

const PASOS = [
    {
        id: 1,
        path: "/perfil/editar/paso-1",
        titulo: "Sobre ti",
        subtitulo: "Ubicación y bio",
    },
    {
        id: 2,
        path: "/perfil/editar/paso-2",
        titulo: "Tus Armas",
        subtitulo: "Habilidades e idiomas",
    },
    {
        id: 3,
        path: "/perfil/editar/paso-3",
        titulo: "Escaparate",
        subtitulo: "CV y enlaces",
    },
] as const;

export default function EditarPerfilLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const pasoActual = PASOS.find((p) => pathname.includes(p.path))?.id || 1;
    const progreso = ((pasoActual - 1) / (PASOS.length - 1)) * 100;

    return (
        <div className="max-w-2xl mx-auto py-6 sm:py-8 px-4">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                        <Sparkles className="size-5" />
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                            Completa tu Perfil
                        </h1>
                        <p className="text-xs text-muted-foreground">
                            Paso {pasoActual} de {PASOS.length}
                        </p>
                    </div>
                </div>
                <Link
                    href="/perfil"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold text-muted-foreground bg-card border border-border hover:text-foreground hover:bg-muted rounded-full transition-all shadow-soft"
                    title="Cerrar y volver a mi perfil"
                >
                    <X className="size-4" />
                    <span className="hidden sm:inline">Cerrar</span>
                </Link>
            </div>

            {/* Stepper */}
            <div className="mb-8 space-y-3">
                <div className="flex items-center justify-between relative">
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-muted rounded-full -z-10" />
                    <div
                        className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary rounded-full -z-10 transition-all duration-500 ease-out"
                        style={{ width: `${progreso}%` }}
                    />
                    {PASOS.map((paso) => {
                        const completado = pasoActual > paso.id;
                        const activo = pasoActual === paso.id;
                        return (
                            <div
                                key={paso.id}
                                className="flex flex-col items-center gap-2 bg-background px-1 sm:px-2"
                            >
                                <div
                                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all border-2 ${
                                        completado
                                            ? "bg-primary text-primary-foreground border-primary shadow-soft"
                                            : activo
                                              ? "bg-card text-primary border-primary shadow-soft scale-110"
                                              : "bg-card text-muted-foreground border-border"
                                    }`}
                                >
                                    {completado ? (
                                        <CheckCircle2 className="size-5" />
                                    ) : (
                                        paso.id
                                    )}
                                </div>
                                <div className="text-center">
                                    <span
                                        className={`text-[10px] sm:text-xs font-bold block ${activo ? "text-primary" : completado ? "text-foreground" : "text-muted-foreground"}`}
                                    >
                                        {paso.titulo}
                                    </span>
                                    <span className="text-[9px] sm:text-[10px] text-muted-foreground hidden sm:block">
                                        {paso.subtitulo}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <JobyBadge tone="teal" size="xs" className="mx-auto block w-fit">
                    {progreso}% completado
                </JobyBadge>
            </div>

            <div className="bg-card p-5 sm:p-8 rounded-2xl border border-border shadow-soft">
                {children}
            </div>
        </div>
    );
}
