"use client";

import { useState } from "react";
import { Flag, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { crearReporteAction } from "@/actions/comunidad/moderacion";
import { TipoReporte, TipoDestinoReporte } from "@prisma/client";

interface ModalReportarProps {
    tipoDestino: TipoDestinoReporte;
    targetId: number;
    tituloElemento?: string;
    onClose?: () => void;
    triggerButton?: React.ReactNode;
}

export default function ModalReportar({
    tipoDestino,
    targetId,
    tituloElemento,
    onClose,
    triggerButton,
}: ModalReportarProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [tipo, setTipo] = useState<TipoReporte>("SPAM");
    const [motivo, setMotivo] = useState("");
    const [enviando, setEnviando] = useState(false);

    const handleOpen = () => setIsOpen(true);
    const handleClose = () => {
        setIsOpen(false);
        if (onClose) onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setEnviando(true);

        const claveDeduplicacion = `rep_${tipoDestino}_${targetId}_${Date.now()}`;
        const res = await crearReporteAction({
            tipoDestino,
            targetId,
            tipo,
            motivo: motivo.trim() || null,
            claveDeduplicacion,
        });

        setEnviando(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(res.mensaje || "Reporte enviado para revisión.");
            handleClose();
        }
    };

    return (
        <>
            {triggerButton ? (
                <div onClick={handleOpen}>{triggerButton}</div>
            ) : (
                <button
                    type="button"
                    onClick={handleOpen}
                    className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-600 transition-colors"
                    title="Reportar contenido"
                >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Reportar</span>
                </button>
            )}

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950">
                            <div className="flex items-center gap-2 text-stone-800 dark:text-stone-200 font-semibold text-base">
                                <AlertTriangle className="w-5 h-5 text-amber-500" />
                                <span>Reportar Incidencia</span>
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition-colors p-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            {tituloElemento && (
                                <p className="text-xs text-stone-500 dark:text-stone-400">
                                    Elemento señalado: <span className="font-medium text-stone-700 dark:text-stone-300">{tituloElemento}</span>
                                </p>
                            )}

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                                    Motivo de la denuncia
                                </label>
                                <select
                                    value={tipo}
                                    onChange={(e) => setTipo(e.target.value as TipoReporte)}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-teal-600"
                                >
                                    <option value="SPAM">Spam o publicidad no deseada</option>
                                    <option value="ACOSO">Acoso o amenazas</option>
                                    <option value="SUPLANTACION">Suplantación de identidad</option>
                                    <option value="FRAUDE_O_COBRO">Fraude, cobros indebidos o vacante engañosa</option>
                                    <option value="CONTENIDO_INAPROPIADO">Contenido ofensivo o inapropiado</option>
                                    <option value="EXPOSICION_DATOS">Exposición de datos personales o confidenciales</option>
                                    <option value="OTRO">Otro motivo</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                                    Detalles adicionales (opcional)
                                </label>
                                <textarea
                                    value={motivo}
                                    onChange={(e) => setMotivo(e.target.value)}
                                    rows={3}
                                    maxLength={500}
                                    placeholder="Describe brevemente qué ocurrió para que el equipo de moderación pueda revisarlo..."
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none"
                                />
                                <span className="text-[11px] text-stone-400 block text-right">
                                    {motivo.length}/500
                                </span>
                            </div>

                            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg p-3 text-xs text-amber-800 dark:text-amber-300">
                                <strong>Privacidad:</strong> Tu identidad no se compartirá con la cuenta reportada. El contenido será evaluado de acuerdo con las normas de convivencia de Joby.
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={enviando}
                                    className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg transition-colors shadow-sm"
                                >
                                    {enviando ? "Enviando..." : "Enviar Reporte"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
