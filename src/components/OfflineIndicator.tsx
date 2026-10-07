"use client";

import { useEffect } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

/**
 * Barra inferior estilo YouTube: full-width, oscura, minimalista.
 *
 * - Color oscuro neutro (`inverse-surface`) — no rojo, no verde; no parece error
 *   ni estado "bueno". Simplemente "no tienes red".
 * - Full-width pegada al fondo (no flotante), con un borde superior sutil
 *   para separar visualmente del contenido.
 * - Copy mínima: solo "Sin conexión".
 * - Al reconectar, la barra se desliza hacia abajo y se dispara un toast
 *   `success` con "Conexión restaurada".
 *
 * Sin i18n keys (regla i18n.md). Tokens semánticos (regla design-system.md).
 */
export default function OfflineIndicator() {
    const { isOnline, justReconnected } = useOnlineStatus();

    useEffect(() => {
        if (justReconnected) {
            toast.success("Conexión restaurada", { duration: 3000 });
        }
    }, [justReconnected]);

    const visible = !isOnline;

    return (
        <div
            role="status"
            aria-live="polite"
            aria-hidden={!visible}
            className={cn(
                "fixed inset-x-0 bottom-0 z-50",
                "bg-inverse-surface text-inverse-surface-foreground",
                "border-t border-white/10",
                "shadow-[0_-2px_8px_rgba(0,0,0,0.15)]",
                "transition-transform duration-300 ease-out",
                visible ? "translate-y-0" : "translate-y-full",
            )}
        >
            <div
                className={cn(
                    "max-w-7xl mx-auto px-4 py-2.5",
                    "flex items-center justify-center gap-2",
                    "text-sm font-medium",
                    "m-safe-bottom",
                )}
            >
                <WifiOff className="size-4 shrink-0 opacity-80" aria-hidden />
                <span>Sin conexión</span>
            </div>
        </div>
    );
}