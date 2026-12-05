"use client";

import { memo, useCallback } from "react";
import { Briefcase, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Experiencia {
    id: number;
    puesto: string;
    empresa: string;
    logros?: string[];
    [key: string]: unknown;
}

export interface ExperienciasSectionProps {
    experiencias: Experiencia[];
    hiddenIds: number[];
    onChange: (index: number, field: string, value: string) => void;
    onLogroChange: (expIndex: number, logroIndex: number, value: string) => void;
    onToggleVisibility: (id: number) => void;
}

function ExperienciasSectionImpl({
    experiencias,
    hiddenIds,
    onChange,
    onLogroChange,
    onToggleVisibility,
}: ExperienciasSectionProps) {
    const isHidden = useCallback((id: number) => hiddenIds.includes(id), [hiddenIds]);

    if (!experiencias || experiencias.length === 0) {
        return (
            <section>
                <div className="flex items-center justify-between mb-3.5">
                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-teal-600" />
                        Experiencia Laboral
                    </h3>
                </div>
                <div className="bg-gradient-to-br from-gray-50 to-slate-50 border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                        <Briefcase className="w-5 h-5 text-gray-300" />
                    </div>
                    <p className="text-xs text-gray-500 font-medium">
                        Aún no agregaste experiencias. Añádelas desde tu perfil para incluirlas en el CV.
                    </p>
                </div>
            </section>
        );
    }

    return (
        <section>
            <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-teal-600" />
                    Experiencia Laboral
                </h3>
                <span className="text-[10px] text-gray-500 italic">Editable</span>
            </div>

            <div className="space-y-3">
                {experiencias.map((exp, i) => {
                    const hidden = isHidden(exp.id);
                    return (
                        <div
                            key={exp.id}
                            className={cn(
                                "bg-white border text-left border-gray-200 p-3.5 rounded-xl relative hover:border-teal-300 hover:shadow-sm transition-all",
                                hidden && "opacity-60 bg-gray-50 border-dashed"
                            )}
                        >
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-bold text-gray-400">
                                    #{i + 1} {hidden && <span className="ml-2 text-rose-500 font-bold uppercase text-[9px]">Oculto en PDF</span>}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onToggleVisibility(exp.id)}
                                    className={cn(
                                        "p-1 rounded transition-colors",
                                        hidden
                                            ? "bg-rose-50 text-rose-500 hover:bg-rose-100"
                                            : "bg-teal-50 text-teal-600 hover:bg-teal-100"
                                    )}
                                    title={hidden ? "Mostrar en el PDF" : "Ocultar en el PDF"}
                                >
                                    {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                            <div className="mb-2.5 grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Puesto</label>
                                    <input
                                        value={exp.puesto}
                                        onChange={(e) => onChange(i, 'puesto', e.target.value)}
                                        className="w-full text-sm border-b border-gray-200 py-1 focus:outline-none focus:border-teal-500 bg-transparent font-semibold text-gray-800 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Empresa</label>
                                    <input
                                        value={exp.empresa}
                                        onChange={(e) => onChange(i, 'empresa', e.target.value)}
                                        className="w-full text-sm border-b border-gray-200 py-1 focus:outline-none focus:border-teal-500 bg-transparent text-gray-700 transition-colors"
                                    />
                                </div>
                            </div>

                            <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mt-1 block">Viñetas / Logros</label>
                            <div className="space-y-1.5 mt-1">
                                {(exp.logros || []).map((logro, idx) => (
                                    <div key={idx} className="flex gap-1.5 items-start">
                                        <span className="text-gray-400 mt-1.5 text-xs">•</span>
                                        <textarea
                                            value={logro}
                                            onChange={(e) => onLogroChange(i, idx, e.target.value)}
                                            rows={2}
                                            className="flex-1 text-[11px] p-1.5 bg-gray-50 border border-gray-100 rounded-lg focus:outline-none focus:bg-white focus:border-teal-300 resize-none leading-relaxed text-gray-600 transition-colors"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

export const ExperienciasSection = memo(ExperienciasSectionImpl);
