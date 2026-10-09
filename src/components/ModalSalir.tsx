"use client";

import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { cn } from "@/lib/utils";

/**
 * Modal de confirmación para cerrar sesión.
 * Solo se monta cuando `open === true`, evitando que su JSX se evalúe en cada
 * navegación (el sidebar re-renderiza con cada cambio de pathname).
 */
export function ModalSalir({
    open,
    onClose,
    className,
}: {
    open: boolean;
    onClose: () => void;
    className?: string;
}) {
    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <div
            className={cn(
                "fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in",
                className
            )}
        >
            <div className="bg-card rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl animate-in zoom-in-95 duration-150 border border-border">
                <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-4 border border-destructive/30">
                    <LogOut className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-foreground mb-1.5">¿Cerrar sesión?</h3>
                <p className="text-xs text-muted-foreground mb-5">
                    Tendrás que volver a ingresar tus credenciales para acceder a tu cuenta.
                </p>
                <div className="flex gap-2.5">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground rounded-xl transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={() => logoutAction()}
                        className="flex-1 px-4 py-2.5 text-xs font-bold text-white bg-destructive hover:bg-destructive/90 rounded-xl shadow-xs transition-colors"
                    >
                        Sí, salir
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}