"use client";

import { memo } from "react";
import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BioSectionProps {
    carrera: string;
    bio: string;
    showCarrera: boolean;
    onToggleCarrera: () => void;
    onBioChange: (value: string) => void;
}

function BioSectionImpl({
    carrera,
    bio,
    showCarrera,
    onToggleCarrera,
    onBioChange,
}: BioSectionProps) {
    const bioLength = bio?.length || 0;
    const recommendedMax = 400;

    return (
        <section>
            <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-teal-600" />
                    Datos Básicos
                </h3>
                <span className="text-[10px] bg-teal-50 text-teal-700 px-2 py-0.5 rounded font-bold border border-teal-100">
                    🔁 Sincronizado con Perfil
                </span>
            </div>

            <div className="space-y-3">
                <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex justify-between items-center mb-1.5">
                        <label className="text-xs font-bold text-gray-700">Título de Carrera / Cargo</label>
                        <button
                            type="button"
                            onClick={onToggleCarrera}
                            className={cn(
                                "text-[10px] px-2 py-0.5 rounded font-bold transition-colors flex items-center gap-1",
                                showCarrera
                                    ? "bg-teal-100 text-teal-700 hover:bg-teal-200"
                                    : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            )}
                            title="Alternar visibilidad del título de carrera en el PDF"
                        >
                            {showCarrera ? 'Visible' : 'Oculto'}
                        </button>
                    </div>
                    <input
                        name="carrera"
                        value={carrera}
                        disabled
                        className="w-full text-sm p-2 bg-gray-100 rounded-md border border-gray-200 text-gray-500 cursor-not-allowed outline-none font-medium"
                    />
                    <p className="text-[9px] text-gray-400 mt-1">
                        Dato oficial no editable. Usa el botón para mostrarlo/ocultarlo en el PDF.
                    </p>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex justify-between items-center mb-1.5">
                        <label className="text-xs font-bold text-gray-700">Extracto / Perfil Profesional</label>
                        <span className={cn(
                            "text-[9px] font-bold tabular-nums",
                            bioLength > recommendedMax ? "text-amber-600" : "text-gray-400"
                        )}>
                            {bioLength} / {recommendedMax}
                        </span>
                    </div>
                    <textarea
                        name="bio"
                        value={bio}
                        onChange={(e) => onBioChange(e.target.value)}
                        rows={4}
                        placeholder="Describe brevemente tu perfil profesional, logros destacados y motivación..."
                        className="w-full text-sm p-2.5 bg-gray-50 rounded-md border border-gray-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none transition-colors"
                    />
                </div>
            </div>
        </section>
    );
}

export const BioSection = memo(BioSectionImpl);
