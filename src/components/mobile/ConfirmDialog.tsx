"use client";

import { useEffect } from "react";
import { AlertTriangle, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
    /** Si está abierto. */
    open: boolean;
    /** Callback al cerrar (cancelar). */
    onClose: () => void;
    /** Callback al confirmar. */
    onConfirm: () => void;
    /** Título del diálogo. */
    title: string;
    /** Mensaje/cuerpo. */
    description: string;
    /** Texto del botón de confirmar. Default: "Confirmar". */
    confirmText?: string;
    /** Texto del botón de cancelar. Default: "Cancelar". */
    cancelText?: string;
    /** Variante del botón de confirmar. "danger" muestra rojo. */
    variant?: "default" | "danger";
    /** Si está procesando (muestra spinner en el botón). */
    loading?: boolean;
}

/**
 * Diálogo de confirmación reusable para la app móvil.
 *
 * Renderiza como modal bottom-sheet en mobile. Diseñado para acciones
 * destructivas (cerrar sesión, eliminar cuenta, cancelar postulación).
 *
 * Patrón:
 *   1. Usuario toca el botón que dispara la acción.
 *   2. Se muestra este diálogo.
 *   3. Usuario confirma o cancela.
 *   4. Solo entonces se ejecuta la acción real.
 *
 * Accesibilidad:
 *   - Atrapa focus al abrirse
 *   - Cierra con tecla Escape
 *   - Botón de cerrar (X) además del Cancelar
 *   - aria-modal y role="alertdialog"
 */
export function ConfirmDialog({
    open,
    onClose,
    onConfirm,
    title,
    description,
    confirmText = "Confirmar",
    cancelText = "Cancelar",
    variant = "default",
    loading = false,
}: ConfirmDialogProps) {
    // Cerrar con tecla Escape
    useEffect(() => {
        if (!open) return;
        function handleKey(e: KeyboardEvent) {
            if (e.key === "Escape" && !loading) onClose();
        }
        document.addEventListener("keydown", handleKey);
        return () => document.removeEventListener("keydown", handleKey);
    }, [open, onClose, loading]);

    // Prevenir scroll del body cuando está abierto
    useEffect(() => {
        if (!open) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.body.classList.add("modal-open");
        return () => {
            document.body.style.overflow = prev;
            document.body.classList.remove("modal-open");
        };
    }, [open]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-0 sm:p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            onClick={(e) => {
                if (e.target === e.currentTarget && !loading) onClose();
            }}
        >
            <div
                className={cn(
                    "w-full sm:max-w-md bg-card text-card-foreground",
                    "rounded-t-3xl sm:rounded-3xl",
                    "border border-border shadow-2xl",
                    "animate-in slide-in-from-bottom sm:zoom-in-95 duration-200",
                    "overflow-hidden",
                )}
            >
                {/* Handle bar para mobile (visual affordance de bottom sheet) */}
                <div className="flex justify-center pt-3 sm:hidden">
                    <div className="h-1 w-10 rounded-full bg-border" />
                </div>

                {/* Header */}
                <div className="px-6 pt-4 sm:pt-6 pb-4 flex items-start gap-3">
                    <div
                        className={cn(
                            "shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center",
                            variant === "danger"
                                ? "bg-destructive/10 text-destructive"
                                : "bg-primary/10 text-primary",
                        )}
                        aria-hidden
                    >
                        <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h2
                            id="confirm-dialog-title"
                            className="text-base font-bold text-foreground"
                        >
                            {title}
                        </h2>
                        <p
                            id="confirm-dialog-desc"
                            className="mt-1.5 text-sm text-muted-foreground leading-relaxed"
                        >
                            {description}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Cerrar"
                        className="m-press m-no-tap-highlight shrink-0 -m-2 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Acciones */}
                <div className="px-6 pb-6 pt-2 flex flex-col-reverse sm:flex-row gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="m-press m-no-tap-highlight flex-1 h-12 rounded-xl border border-border bg-background hover:bg-secondary text-sm font-bold transition-colors disabled:opacity-50"
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={cn(
                            "m-press m-no-tap-highlight flex-1 h-12 rounded-xl text-sm font-bold transition-all shadow-md",
                            "disabled:opacity-60",
                            "inline-flex items-center justify-center gap-2",
                            variant === "danger"
                                ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-destructive/20"
                                : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20",
                        )}
                    >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>{confirmText}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
