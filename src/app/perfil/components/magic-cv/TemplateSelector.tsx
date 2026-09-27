"use client";

import { memo, useMemo } from "react";
import { Layout, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PlantillaConfig {
    id: string;
    nombre: string;
    desc: string;
    base: string;
    variante: string;
}

export interface TemplateSelectorProps {
    templates: PlantillaConfig[];
    selectedId: string;
    onSelect: (id: string) => void;
}

function TemplateSelectorImpl({ templates, selectedId, onSelect }: TemplateSelectorProps) {
    const selectedTemplate = useMemo(
        () => templates.find(t => t.id === selectedId),
        [templates, selectedId]
    );

    return (
        <section>
            <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layout className="w-3.5 h-3.5 text-teal-600" />
                    Librería de Plantillas
                </h3>
                <span className="text-[10px] bg-gradient-to-r from-teal-100 to-emerald-100 text-teal-800 px-2 py-0.5 rounded-full font-black border border-teal-200/60">
                    {templates.length} Diseños
                </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                {templates.map((t) => {
                    const isSelected = selectedTemplate?.id === t.id;
                    return (
                        <button
                            key={t.id}
                            onClick={() => onSelect(t.id)}
                            className={cn(
                                "group text-left relative p-3 rounded-xl border-2 transition-all overflow-hidden",
                                isSelected
                                    ? "border-teal-600 bg-gradient-to-br from-teal-50 to-emerald-50 shadow-md ring-1 ring-teal-600"
                                    : "border-gray-200 hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 bg-white"
                            )}
                        >
                            {/* Mini-preview del layout */}
                            <div className={cn(
                                "h-12 rounded-md mb-2 border transition-colors overflow-hidden flex",
                                isSelected ? "border-teal-200 bg-white" : "border-gray-100 bg-gray-50"
                            )}>
                                {t.base === "moderno" && (
                                    <>
                                        <div className="w-1/3 bg-current opacity-10" style={{ color: '#0f766e' }} />
                                        <div className="flex-1 p-1 space-y-1">
                                            <div className="h-1 bg-gray-300 rounded w-2/3" />
                                            <div className="h-1 bg-gray-200 rounded w-full" />
                                            <div className="h-1 bg-gray-200 rounded w-4/5" />
                                        </div>
                                    </>
                                )}
                                {t.base === "ejecutivo" && (
                                    <div className="flex-1 p-1 space-y-1">
                                        <div className="h-1.5 bg-gray-700 rounded w-1/2 mx-auto" />
                                        <div className="h-px bg-gray-300 w-full" />
                                        <div className="h-1 bg-gray-200 rounded w-full" />
                                        <div className="h-1 bg-gray-200 rounded w-3/4" />
                                    </div>
                                )}
                                {t.base === "minimalista" && (
                                    <div className="flex-1 p-1.5 space-y-1 flex flex-col items-center">
                                        <div className="h-1.5 bg-gray-400 rounded w-1/3" />
                                        <div className="h-1 bg-gray-200 rounded w-1/2" />
                                        <div className="h-1 bg-gray-200 rounded w-2/3" />
                                    </div>
                                )}
                                {t.base === "creativo" && (
                                    <div className="flex-1 grid grid-cols-2 gap-0.5 p-0.5">
                                        <div className="bg-current opacity-20 rounded-sm" style={{ color: '#0f766e' }} />
                                        <div className="space-y-0.5">
                                            <div className="h-0.5 bg-gray-200 rounded w-full" />
                                            <div className="h-0.5 bg-gray-200 rounded w-3/4" />
                                        </div>
                                    </div>
                                )}
                                {(t.base === "minimalista_centrado" || t.base === "tradicional") && (
                                    <div className="flex-1 p-1.5 space-y-1">
                                        <div className="h-1.5 bg-gray-600 rounded w-1/3 mx-auto" />
                                        <div className="h-px bg-gray-300" />
                                        <div className="h-1 bg-gray-200 rounded w-full" />
                                        <div className="h-1 bg-gray-200 rounded w-5/6" />
                                    </div>
                                )}
                            </div>
                            <p className={cn(
                                "text-[11px] font-bold truncate",
                                isSelected ? "text-teal-800" : "text-gray-700"
                            )}>{t.nombre}</p>
                            <p className="text-[9px] text-gray-500 truncate mt-0.5">{t.desc}</p>

                            {isSelected && (
                                <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-teal-600 flex items-center justify-center shadow-md">
                                    <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

export const TemplateSelector = memo(TemplateSelectorImpl);
