"use client";

import React, { useState, useEffect, useTransition } from "react";
import { createPortal } from "react-dom";
import { X, Share2, Sparkles, Loader2, EyeOff } from "lucide-react";
import { TarjetaLogroPublicacion } from "../comunidad/TarjetaLogroPublicacion";
import { publicarTarjetaLogroAction, retirarTarjetaLogroAction } from "@/actions/experiencias/publicacion";
import { useScrollLock } from "@/hooks/useScrollLock";
import { JobyButton, JobyConfirmDialog } from "@/components/joby";

interface InsigniaStats {
    id: number;
    empresa?: { nombre_comercial?: string | null };
    empresaNombreExterno?: string | null;
    puestoFuncion: string;
    compartidaEnMuro: boolean;
    [key: string]: unknown;
}

interface ModalCompartirInsigniaProps {
    isOpen: boolean;
    onClose: () => void;
    estadia: InsigniaStats | null;
    onSuccess: (compartida: boolean, mensaje: string) => void;
}

export function ModalCompartirInsignia({
    isOpen,
    onClose,
    estadia,
    onSuccess
}: ModalCompartirInsigniaProps) {
    const [mounted, setMounted] = useState(false);
    const [mensajePersonal, setMensajePersonal] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [confirmRetirar, setConfirmRetirar] = useState(false);
    const [isPending, startTransition] = useTransition();

    useScrollLock(isOpen);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen || !estadia || !mounted) return null;

    const nombreEmpresa = estadia.empresa?.nombre_comercial || estadia.empresaNombreExterno || "la Empresa";
    const defaultPlaceholder = `¡Muy orgulloso de haber concluido mi estadía como ${estadia.puestoFuncion} en ${nombreEmpresa} y obtener mi Insignia Oficial Verificada! 🎓✨`;

    const handlePublicar = () => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await publicarTarjetaLogroAction({
                    experienciaId: estadia.id,
                    mensajePersonal: mensajePersonal.trim() || undefined
                });

                if (res.success) {
                    onSuccess(true, res.mensaje || "¡Insignia compartida con éxito en el muro de la comunidad!");
                    onClose();
                } else {
                    setError(res.error || "No se pudo compartir la insignia.");
                }
            } catch {
                setError("Ocurrió un error inesperado al publicar en la comunidad.");
            }
        });
    };

    const handleRetirar = () => {
        setError(null);
        startTransition(async () => {
            try {
                const res = await retirarTarjetaLogroAction({
                    experienciaId: estadia.id
                });

                if (res.success) {
                    onSuccess(false, "Insignia retirada del muro comunitario.");
                    setConfirmRetirar(false);
                    onClose();
                } else {
                    setError(res.error || "Error al retirar del muro.");
                }
            } catch {
                setError("Ocurrió un error inesperado.");
            }
        });
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200 overflow-y-auto"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden my-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/80 dark:bg-stone-800/40">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
                            <Share2 className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-1.5">
                                <span>Compartir Insignia Oficial</span>
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                            </h3>
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                                Tu logro aparecerá con una credencial verificada en la comunidad.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Content con scroll */}
                <div className="p-5 overflow-y-auto space-y-4 flex-1">
                    {error && (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                            {error}
                        </div>
                    )}

                    {/* Mensaje opcional */}
                    <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                            Mensaje para tu publicación (opcional)
                        </label>
                        <textarea
                            value={mensajePersonal}
                            onChange={(e) => setMensajePersonal(e.target.value)}
                            placeholder={defaultPlaceholder}
                            rows={2}
                            maxLength={500}
                            className="w-full text-xs p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-800/60 text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-teal-500 transition-all resize-none"
                        />
                        <div className="flex justify-between text-[11px] text-stone-400">
                            <span>Si lo dejas vacío, se usará un mensaje automático.</span>
                            <span>{mensajePersonal.length}/500</span>
                        </div>
                    </div>

                    {/* Vista Previa de la Credencial Gráfica */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-stone-700 dark:text-stone-300">
                            <span className="flex items-center gap-1 text-teal-700 dark:text-teal-400">
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                Vista Previa de la Credencial:
                            </span>
                            <span className="text-[11px] font-normal text-stone-400">
                                Así se verá en el muro
                            </span>
                        </div>

                        {/* Tarjeta Visual de Credencial */}
                        <div className="pointer-events-none select-none">
                            <TarjetaLogroPublicacion experiencia={estadia as any} />
                        </div>
                    </div>
                </div>

                {/* Footer / Botonera */}
                <div className="px-5 py-3.5 bg-stone-50 dark:bg-stone-800/50 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
                    <div>
                        {estadia.compartidaEnMuro && (
                            <JobyButton
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmRetirar(true)}
                                leftIcon={<EyeOff className="w-3.5 h-3.5" />}
                                className="text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                            >
                                Retirar del Muro
                            </JobyButton>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3.5 py-2 text-xs font-bold text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={handlePublicar}
                            disabled={isPending}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                        >
                            {isPending ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Publicando...</span>
                                </>
                            ) : (
                                <>
                                    <Share2 className="w-3.5 h-3.5" />
                                    <span>{estadia.compartidaEnMuro ? "Actualizar Publicación" : "Publicar en Comunidad"}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <JobyConfirmDialog
                open={confirmRetirar}
                onOpenChange={setConfirmRetirar}
                title="¿Retirar insignia del muro?"
                description="Tu experiencia seguirá visible en tu perfil, pero la tarjeta del muro de la comunidad se quitará."
                confirmLabel={isPending ? "Retirando..." : "Sí, retirar"}
                tone="warning"
                loading={isPending}
                onConfirm={handleRetirar}
            />
        </div>,
        document.body
    );
}
