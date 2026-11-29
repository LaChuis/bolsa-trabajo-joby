"use client";

import { useState } from "react";
import { RecomendacionExplicable } from "@/actions/vacantes/recomendaciones";
import { Sparkles, ChevronDown, ChevronUp, CheckCircle, AlertCircle, Building2, MapPin, Briefcase } from "lucide-react";
import Link from "next/link";

interface Props {
    recomendaciones: RecomendacionExplicable[];
}

export default function RecomendacionesExplicablesWidget({ recomendaciones }: Props) {
    const [desplegadoId, setDesplegadoId] = useState<number | null>(null);

    if (!recomendaciones || recomendaciones.length === 0) {
        return null;
    }

    return (
        <div className="bg-gradient-to-br from-teal-50/70 via-stone-50 to-emerald-50/40 dark:from-stone-900 dark:via-stone-900/80 dark:to-teal-950/20 rounded-3xl p-6 border border-teal-200/80 dark:border-teal-900/40 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-bold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Recomendaciones Explicables Joby</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                        Vacantes con Mayor Afinidad a tu Perfil
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                        Calculadas de forma transparente a partir de tus habilidades, carrera y experiencias acreditadas.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {recomendaciones.slice(0, 4).map((rec) => {
                    const estaDesplegado = desplegadoId === rec.vacanteId;

                    return (
                        <div
                            key={rec.vacanteId}
                            className="bg-white dark:bg-stone-900/90 rounded-2xl p-4 sm:p-5 border border-stone-200/90 dark:border-stone-800 shadow-xs hover:border-teal-400/60 transition-all flex flex-col justify-between gap-3"
                        >
                            <div className="space-y-3">
                                {/* Encabezado con Score de Afinidad */}
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                                            {rec.titulo}
                                        </h4>
                                        <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1 mt-0.5">
                                            <Building2 className="w-3 h-3 text-stone-400" />
                                            <span className="truncate">{rec.empresaNombre}</span>
                                        </p>
                                    </div>

                                    {/* Insignia de Score Transparente */}
                                    <div className="flex flex-col items-end shrink-0">
                                        <span
                                            className={`text-xs font-extrabold px-2.5 py-1 rounded-xl flex items-center gap-1 ${
                                                rec.score >= 75
                                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                    : "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                                            }`}
                                        >
                                            <Sparkles className="w-3 h-3" />
                                            <span>{rec.score}% Match</span>
                                        </span>
                                    </div>
                                </div>

                                {/* Modalidad y Contrato */}
                                <div className="flex flex-wrap gap-1.5 text-[11px]">
                                    <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-medium">
                                        {rec.tipoContrato.replace("_", " ")}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-medium">
                                        {rec.modalidad}
                                    </span>
                                </div>

                                {/* Botón para desplegar Explicación */}
                                <button
                                    onClick={() => setDesplegadoId(estaDesplegado ? null : rec.vacanteId)}
                                    className="w-full pt-1 text-left flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800"
                                >
                                    <span>¿Por qué te la recomendamos?</span>
                                    {estaDesplegado ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>

                                {/* Desglose Explicable */}
                                {estaDesplegado && (
                                    <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-2.5 text-xs">
                                        <div className="space-y-1">
                                            {rec.razonesPositivas.map((razon, idx) => (
                                                <div key={idx} className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                                                    <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                                    <span className="leading-tight">{razon}</span>
                                                </div>
                                            ))}
                                        </div>

                                        {rec.puntosMejora.length > 0 && (
                                            <div className="space-y-1 pt-1 border-t border-stone-100 dark:border-stone-800">
                                                {rec.puntosMejora.map((punto, idx) => (
                                                    <div key={idx} className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
                                                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                                        <span className="leading-tight">{punto}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="pt-2 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-end">
                                <Link
                                    href={rec.enlace}
                                    className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                                >
                                    Ver Convocatoria &rarr;
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
