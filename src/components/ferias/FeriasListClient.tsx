"use client";

import { useState } from "react";
import { inscribirseFeriaAction } from "@/actions/ferias/gestion";
import { Calendar, Building2, Users, ArrowRight, CheckCircle2, Sparkles, MapPin } from "lucide-react";
import Link from "next/link";

interface Props {
    ferias: any[];
    inscripcionesUsuario: number[];
    esEstudiante: boolean;
    esEmpresa: boolean;
}

export default function FeriasListClient({
    ferias,
    inscripcionesUsuario: inscripcionesIniciales,
    esEstudiante,
    esEmpresa
}: Props) {
    const [inscripciones, setInscripciones] = useState<number[]>(inscripcionesIniciales);
    const [inscribiendoId, setInscribiendoId] = useState<number | null>(null);

    const handleInscribirse = async (feriaId: number) => {
        setInscribiendoId(feriaId);
        try {
            const res = await inscribirseFeriaAction(feriaId);
            if (res.success) {
                setInscripciones((prev) => [...prev, feriaId]);
            } else {
                alert(res.error || "No fue posible registrar la inscripción.");
            }
        } catch (err: any) {
            alert(err.message || "Error al conectar.");
        } finally {
            setInscribiendoId(null);
        }
    };

    return (
        <div className="space-y-8">
            {/* Header del Catálogo de Ferias */}
            <div className="bg-gradient-to-r from-teal-800 via-teal-900 to-stone-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10 space-y-3">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold backdrop-blur-sm border border-teal-500/30">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Encuentro Institucional de Empleo y Estadías</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                        Ferias Universitarias de Empleo UTCH
                    </h1>
                    <p className="text-stone-300 text-sm max-w-2xl leading-relaxed">
                        Conéctate directamente con reclutadores de Quintana Roo y la región. Explora stands virtuales de empresas aprobadas, vacantes exclusivas y agenda de presentaciones.
                    </p>
                </div>
            </div>

            {/* Listado de Ferias */}
            {ferias.length === 0 ? (
                <div className="text-center py-20 bg-white dark:bg-stone-900 rounded-3xl border border-dashed border-stone-300 dark:border-stone-800 p-8">
                    <Calendar className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                    <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
                        No hay ferias activas o programadas en este momento.
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
                        La Universidad Tecnológica de Chetumal anunciará próximamente la siguiente feria de vinculación profesional y estadías.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {ferias.map((feria) => {
                        const estaInscrito = inscripciones.includes(feria.id);
                        const fechaInicio = new Date(feria.fechaInicio);
                        const fechaFin = new Date(feria.fechaFin);

                        return (
                            <div
                                key={feria.id}
                                className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200/80 dark:border-stone-800 shadow-sm hover:shadow-md hover:border-teal-500/40 transition-all flex flex-col justify-between gap-6"
                            >
                                <div className="space-y-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="space-y-1">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full">
                                                {feria.estatus === "EN_CURSO" ? "🔴 En Curso Ahora" : "📅 Próximo Evento"}
                                            </span>
                                            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 pt-1">
                                                {feria.titulo}
                                            </h3>
                                        </div>
                                    </div>

                                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                                        {feria.descripcion}
                                    </p>

                                    {/* Metadatos */}
                                    <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800/80 text-xs text-stone-500 dark:text-stone-400">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4 text-teal-600 shrink-0" />
                                            <span>
                                                {fechaInicio.toLocaleDateString("es-MX", { day: "numeric", month: "long" })} al{" "}
                                                {fechaFin.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}
                                            </span>
                                        </div>

                                        {feria.ubicacionVirtual && (
                                            <div className="flex items-center gap-2">
                                                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                                                <span>{feria.ubicacionVirtual}</span>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-4 pt-1 text-[11px]">
                                            <span className="flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-300">
                                                <Building2 className="w-3.5 h-3.5 text-stone-400" />
                                                {feria._count?.empresas || 0} empresas participantes
                                            </span>
                                            <span className="flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-300">
                                                <Users className="w-3.5 h-3.5 text-stone-400" />
                                                {feria._count?.asistentes || 0} estudiantes registrados
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
                                    <Link
                                        href={`/ferias/${feria.id}`}
                                        className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300 hover:text-teal-600 transition-colors"
                                    >
                                        <span>Ver Stands y Vacantes</span>
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>

                                    {esEstudiante && (
                                        estaInscrito ? (
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-3 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Inscrito</span>
                                            </span>
                                        ) : (
                                            <button
                                                onClick={() => handleInscribirse(feria.id)}
                                                disabled={inscribiendoId === feria.id}
                                                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                            >
                                                {inscribiendoId === feria.id ? "Inscribiendo..." : "Inscribirme"}
                                            </button>
                                        )
                                    )}

                                    {esEmpresa && (
                                        <Link
                                            href={`/ferias/${feria.id}`}
                                            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                        >
                                            Gestionar Stand
                                        </Link>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
