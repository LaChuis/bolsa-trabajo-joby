"use client";

import { memo } from "react";
import { Palette, Type, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const COLORS = [
    { name: 'Teal Institucional', hex: '#0F766E' },
    { name: 'Azul Profundo', hex: '#1E3A8A' },
    { name: 'Gris Carbón', hex: '#374151' },
    { name: 'Violeta Royal', hex: '#5B21B6' },
    { name: 'Rojo Carmesí', hex: '#991B1B' },
] as const;

export type FontSize = 'sm' | 'md' | 'lg';
export type LineSpacing = 'compact' | 'normal' | 'spacious';
export type FontFamily = 'Helvetica' | 'Times-Roman' | 'Courier';

export interface VisualSettingsProps {
    accentColor: string;
    showPhoto: boolean;
    singlePage: boolean;
    fontSize: FontSize;
    lineSpacing: LineSpacing;
    fontFamily: FontFamily;
    onAccentColorChange: (color: string) => void;
    onShowPhotoChange: (value: boolean) => void;
    onSinglePageChange: (value: boolean) => void;
    onFontSizeChange: (value: FontSize) => void;
    onLineSpacingChange: (value: LineSpacing) => void;
    onFontFamilyChange: (value: FontFamily) => void;
}

function ModernToggle({
    checked,
    onChange,
    label,
    description,
    accentClass = "peer-checked:bg-teal-600",
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    description?: string;
    accentClass?: string;
}) {
    return (
        <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-gray-200 shadow-sm hover:border-teal-200 transition-colors">
            <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-800">{label}</p>
                {description && <p className="text-[9px] text-gray-500 mt-0.5">{description}</p>}
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={cn(
                    "relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-1",
                    checked ? accentClass : "bg-gray-200"
                )}
            >
                <span
                    className={cn(
                        "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform",
                        checked ? "translate-x-5" : "translate-x-1"
                    )}
                />
            </button>
        </div>
    );
}

function VisualSettingsImpl({
    accentColor,
    showPhoto,
    singlePage,
    fontSize,
    lineSpacing,
    fontFamily,
    onAccentColorChange,
    onShowPhotoChange,
    onSinglePageChange,
    onFontSizeChange,
    onLineSpacingChange,
    onFontFamilyChange,
}: VisualSettingsProps) {
    return (
        <section>
            <h3 className="text-xs font-black text-gray-800 mb-3.5 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-teal-600" />
                Ajustes Visuales
            </h3>

            <div className="flex flex-col sm:flex-row gap-3 mb-3">
                <div className="flex-1 bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                    <label className="text-xs font-bold text-gray-700 block mb-2">Color de Acento</label>
                    <div className="flex gap-2 flex-wrap">
                        {COLORS.map(c => (
                            <button
                                key={c.hex}
                                onClick={() => onAccentColorChange(c.hex)}
                                className={cn(
                                    "w-7 h-7 rounded-full border-2 transition-all relative",
                                    accentColor === c.hex
                                        ? "border-gray-900 scale-110 shadow-md ring-2 ring-offset-1 ring-gray-300"
                                        : "border-transparent hover:scale-105 hover:shadow-sm"
                                )}
                                style={{ backgroundColor: c.hex }}
                                title={c.name}
                                aria-label={c.name}
                            >
                                {accentColor === c.hex && (
                                    <span className="absolute inset-0 flex items-center justify-center text-white text-[10px] font-bold">✓</span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 flex flex-col gap-2.5">
                    <ModernToggle
                        checked={showPhoto}
                        onChange={onShowPhotoChange}
                        label="Incluir foto"
                        description="¿Inyectar avatar en el PDF?"
                    />
                    <ModernToggle
                        checked={singlePage}
                        onChange={onSinglePageChange}
                        label="Ajustar a 1 hoja"
                        description="Compacta márgenes y fuentes"
                        accentClass="peer-checked:bg-emerald-600"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                    <label className="text-xs font-bold text-gray-700 block mb-2 flex items-center gap-1">
                        <Type className="w-3 h-3" /> Tipografía
                    </label>
                    <select
                        value={fontFamily}
                        onChange={(e) => onFontFamilyChange(e.target.value as FontFamily)}
                        className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-teal-500 font-medium text-gray-700"
                    >
                        <option value="Helvetica">Sans (Helvetica)</option>
                        <option value="Times-Roman">Serif (Times)</option>
                        <option value="Courier">Mono (Courier)</option>
                    </select>
                </div>
                <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                    <label className="text-xs font-bold text-gray-700 block mb-2">Tamaño</label>
                    <select
                        value={fontSize}
                        disabled={singlePage}
                        onChange={(e) => onFontSizeChange(e.target.value as FontSize)}
                        className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-teal-500 font-medium text-gray-700 disabled:opacity-50"
                    >
                        <option value="sm">Pequeño</option>
                        <option value="md">Mediano</option>
                        <option value="lg">Grande</option>
                    </select>
                </div>
                <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                    <label className="text-xs font-bold text-gray-700 block mb-2 flex items-center gap-1">
                        <Maximize2 className="w-3 h-3" /> Espaciado
                    </label>
                    <select
                        value={lineSpacing}
                        disabled={singlePage}
                        onChange={(e) => onLineSpacingChange(e.target.value as LineSpacing)}
                        className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-teal-500 font-medium text-gray-700 disabled:opacity-50"
                    >
                        <option value="compact">Compacto</option>
                        <option value="normal">Normal</option>
                        <option value="spacious">Espacioso</option>
                    </select>
                </div>
            </div>
        </section>
    );
}

export const VisualSettings = memo(VisualSettingsImpl);
