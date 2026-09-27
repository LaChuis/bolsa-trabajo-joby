"use client";

import { memo } from "react";
import { GripVertical, ArrowUp, ArrowDown, Eye, EyeOff, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionConfig {
    id: string;
    label: string;
    visible: boolean;
}

export interface SectionOrderProps {
    sections: SectionConfig[];
    onReorder: (draggedIndex: number, dropIndex: number) => void;
    onMoveUp: (index: number) => void;
    onMoveDown: (index: number) => void;
    onToggle: (id: string) => void;
}

function SectionOrderImpl({
    sections,
    onReorder,
    onMoveUp,
    onMoveDown,
    onToggle,
}: SectionOrderProps) {
    const handleDragStart = (e: React.DragEvent, index: number) => {
        e.stopPropagation();
        e.dataTransfer.setData("draggedIndex", index.toString());
        e.dataTransfer.effectAllowed = "move";
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        e.stopPropagation();
        const draggedIndexStr = e.dataTransfer.getData("draggedIndex");
        if (!draggedIndexStr) return;
        const draggedIndex = parseInt(draggedIndexStr, 10);
        onReorder(draggedIndex, dropIndex);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    return (
        <section>
            <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-600" />
                    Estructura del PDF
                </h3>
                <span className="text-[10px] text-gray-500 italic">Arrastra para reordenar</span>
            </div>

            <div className="space-y-2">
                {sections.map((sec, index) => (
                    <div
                        key={sec.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, index)}
                        className={cn(
                            "flex items-center justify-between p-2.5 bg-white border rounded-lg transition-all cursor-move group",
                            sec.visible
                                ? "border-gray-200 hover:bg-teal-50/30 hover:border-teal-300 hover:shadow-sm"
                                : "border-dashed border-gray-200 opacity-60 hover:opacity-80"
                        )}
                    >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-gray-400 shrink-0 group-hover:text-teal-600 transition-colors" />

                            <div className="flex flex-col gap-0.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => onMoveUp(index)}
                                    disabled={index === 0}
                                    className="p-0.5 text-gray-400 hover:text-teal-600 disabled:opacity-30 disabled:hover:text-gray-400 rounded transition-colors hover:bg-teal-50"
                                    title="Subir sección"
                                >
                                    <ArrowUp className="w-3 h-3" strokeWidth={3} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onMoveDown(index)}
                                    disabled={index === sections.length - 1}
                                    className="p-0.5 text-gray-400 hover:text-teal-600 disabled:opacity-30 disabled:hover:text-gray-400 rounded transition-colors hover:bg-teal-50"
                                    title="Bajar sección"
                                >
                                    <ArrowDown className="w-3 h-3" strokeWidth={3} />
                                </button>
                            </div>

                            <span className={cn(
                                "text-xs font-semibold truncate",
                                sec.visible ? "text-gray-700" : "text-gray-400 line-through"
                            )}>{sec.label}</span>
                        </div>
                        <button
                            onClick={() => onToggle(sec.id)}
                            className={cn(
                                "flex items-center gap-1 text-[10px] px-2 py-1 rounded-md w-14 text-center justify-center font-bold transition-colors shrink-0",
                                sec.visible
                                    ? "bg-teal-100 text-teal-700 hover:bg-teal-200"
                                    : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            )}
                            title={sec.visible ? "Visible en el PDF" : "Oculto en el PDF"}
                        >
                            {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{sec.visible ? 'ON' : 'OFF'}</span>
                        </button>
                    </div>
                ))}
            </div>
        </section>
    );
}

export const SectionOrder = memo(SectionOrderImpl);
