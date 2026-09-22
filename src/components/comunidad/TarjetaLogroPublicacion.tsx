"use client";

import React from "react";
import {
    Award,
    ShieldCheck,
    GraduationCap,
    Building2,
    Calendar,
    Sparkles,
    CheckCircle2,
    Info
} from "lucide-react";

interface TarjetaLogroPublicacionProps {
    experiencia: {
        id: number;
        puestoFuncion: string;
        tipo: string;
        fechaInicio: Date | string;
        fechaFin?: Date | string | null;
        esActual?: boolean;
        actividades?: string | null;
        aportacionLogro?: string | null;
        habilidades?: string[];
        estatusConfirmacion: string;
        empresaNombreExterno?: string | null;
        empresa?: {
            id: number;
            nombre_comercial: string;
            logo_url?: string | null;
            estatus_verificacion?: string;
        } | null;
    };
}

export function TarjetaLogroPublicacion({ experiencia }: TarjetaLogroPublicacionProps) {
    const nombreEmpresa = experiencia.empresa?.nombre_comercial || experiencia.empresaNombreExterno || "Empresa";
    const fechaInicioStr = new Date(experiencia.fechaInicio).toLocaleDateString([], { month: "short", year: "numeric" });
    const fechaFinStr = experiencia.esActual
        ? "Presente"
        : (experiencia.fechaFin ? new Date(experiencia.fechaFin).toLocaleDateString([], { month: "short", year: "numeric" }) : "");

    // Tipología legible
    const tiposLegibles: Record<string, string> = {
        ESTADIA_PRACTICAS: "Estadía Profesional / Prácticas",
        SERVICIO_SOCIAL: "Servicio Social",
        EMPLEO_FORMAL: "Empleo Profesional",
        PROYECTO_INTEGRADOR: "Proyecto Integrador",
        OTRO: "Experiencia Profesional"
    };

    const tipoLabel = tiposLegibles[experiencia.tipo] || "Experiencia";

    return (
        <div className="my-3 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/50 via-white to-emerald-50/30 p-4 sm:p-5 shadow-xs transition-all hover:shadow-sm">
            {/* Cabecera con Insignia de Validación */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100/70 pb-3 mb-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
                    <Award className="w-4 h-4 text-teal-600" />
                    <span>Logro Acreditado</span>
                    <span className="text-gray-300">•</span>
                    <span className="text-[11px] font-semibold text-gray-500">{tipoLabel}</span>
                </div>

                {/* Badge Oficial según Estatus */}
                {experiencia.estatusConfirmacion === "CONFIRMADA_EMPRESA" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Participación confirmada por la empresa
                    </span>
                )}

                {experiencia.estatusConfirmacion === "CONFIRMADA_INSTITUCION" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 shadow-2xs">
                        <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                        Práctica concluida validada por la UTCH
                    </span>
                )}

                {experiencia.estatusConfirmacion !== "CONFIRMADA_EMPRESA" && experiencia.estatusConfirmacion !== "CONFIRMADA_INSTITUCION" && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-stone-500" />
                        Declarada por el estudiante
                    </span>
                )}
            </div>

            {/* Contenido Central: Empresa y Puesto */}
            <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white border border-teal-100 shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
                    {experiencia.empresa?.logo_url ? (
                        <img
                            src={experiencia.empresa.logo_url}
                            alt={nombreEmpresa}
                            className="w-full h-full object-contain p-1"
                        />
                    ) : (
                        <Building2 className="w-5 h-5 text-teal-600" />
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-extrabold text-gray-900 tracking-tight">
                        {experiencia.puestoFuncion}
                    </h4>
                    <p className="text-xs font-semibold text-teal-800 mt-0.5">
                        {nombreEmpresa}
                    </p>
                    <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-1">
                        <Calendar className="w-3 h-3 text-gray-400 shrink-0" />
                        <span>{fechaInicioStr} - {fechaFinStr}</span>
                    </p>
                </div>
            </div>

            {/* Aportación o Logro Concreto */}
            {experiencia.aportacionLogro && (
                <div className="mt-3 bg-white/80 rounded-xl p-3 border border-teal-100/80 text-xs text-gray-700 leading-relaxed">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1 mb-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        Aportación destacada
                    </div>
                    "{experiencia.aportacionLogro}"
                </div>
            )}

            {/* Habilidades aplicadas */}
            {experiencia.habilidades && experiencia.habilidades.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {experiencia.habilidades.map((h, i) => (
                        <span
                            key={i}
                            className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-white text-teal-800 border border-teal-100"
                        >
                            {h}
                        </span>
                    ))}
                </div>
            )}

            {/* Pie de Garantía de Privacidad */}
            <div className="mt-3 pt-2.5 border-t border-teal-100/60 flex items-center gap-1 text-[10px] text-gray-400">
                <Info className="w-3 h-3 text-teal-600 shrink-0" />
                <span>Hechos y fechas verificados de forma independiente. Constancias y expedientes privados no se exponen.</span>
            </div>
        </div>
    );
}
