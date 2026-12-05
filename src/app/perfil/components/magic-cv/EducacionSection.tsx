"use client";

import { memo, useCallback } from "react";
import { GraduationCap, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Educacion {
    id: number;
    titulo: string;
    año?: string | number;
    institucion: string;
    [key: string]: unknown;
}

export interface EducacionSectionProps {
    educacion: Educacion[];
    hiddenIds: number[];
    onChange: (index: number, field: string, value: string) => void;
    onToggleVisibility: (id: number) => void;
}

function EducacionSectionImpl({
    educacion,
    hiddenIds,
    onChange,
    onToggleVisibility,
}: EducacionSectionProps) {
    const isHidden = useCallback((id: number) => hiddenIds.includes(id), [hiddenIds]);

    if (!educacion || educacion.length === 0) {
        return (
            <section>
                <div className="flex items-center justify-between mb-3.5">
                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
                        Formación Académica
                    </h3>
                </div>
                <div className="bg-gradient-to-br from-gray-50 to-slate-50 border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                        <GraduationCap className="w-5 h-5 text-gray-300" />
                    </div>
                    <p className="text-xs text-gray-500 font-medium">
                        Aún no agregaste formación adicional. Añádela desde tu perfil para incluirla en el CV.
                    </p>
                </div>
            </section>
        );
    }

    return (
        <section>
            <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
                    Formación Académica
                </h3>
                <span className="text-[10px] text-gray-500 italic">Editable</span>
            </div>

            <div className="space-y-3">
                {educacion.map((edu, i) => {
                    const hidden = isHidden(edu.id);
                    return (
                        <div
                            key={edu.id}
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
                                    onClick={() => onToggleVisibility(edu.id)}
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
                            <div className="mb-2.5 grid grid-cols-3 gap-2.5">
                                <div className="col-span-2">
                                    <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Título / Certificación</label>
                                    <input
                                        value={edu.titulo}
                                        onChange={(e) => onChange(i, 'titulo', e.target.value)}
                                        className="w-full text-sm border-b border-gray-200 py-1 focus:outline-none focus:border-teal-500 bg-transparent font-semibold text-gray-800 transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Año</label>
                                    <input
                                        type="number"
                                        value={edu.año || ''}
                                        onChange={(e) => onChange(i, 'año', e.target.value)}
                                        className="w-full text-sm border-b border-gray-200 py-1 focus:outline-none focus:border-teal-500 bg-transparent font-semibold text-gray-800 transition-colors"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Institución</label>
                                <input
                                    value={edu.institucion}
                                    onChange={(e) => onChange(i, 'institucion', e.target.value)}
                                    className="w-full text-sm border-b border-gray-200 py-1 focus:outline-none focus:border-teal-500 bg-transparent text-gray-700 transition-colors"
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

export const EducacionSection = memo(EducacionSectionImpl);
