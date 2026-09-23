"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function useNotificacionesLigeras() {
    const router = useRouter();
    const lastRevisionRef = useRef<string | null>(null);
    const initializedRef = useRef<boolean>(false);
    const timeoutIdRef = useRef<NodeJS.Timeout | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        let isMounted = true;
        let isTabVisible = typeof document !== "undefined" ? !document.hidden : true;
        let errorCount = 0;

        const scheduleNext = (delayMs: number) => {
            if (!isMounted) return;
            if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
            timeoutIdRef.current = setTimeout(checkVersion, delayMs);
        };

        const checkVersion = async () => {
            if (!isMounted || !isTabVisible) return;

            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            abortControllerRef.current = new AbortController();

            try {
                const res = await fetch("/api/notificaciones/version", {
                    cache: "no-store",
                    signal: abortControllerRef.current.signal
                });

                if (!res.ok) {
                    if (res.status === 401 || res.status === 403) {
                        // Sesión cerrada o suspendida; detener sondeo
                        return;
                    }
                    errorCount++;
                    const backoff = Math.min(60000, 20000 * Math.pow(1.5, errorCount));
                    scheduleNext(backoff);
                    return;
                }

                const data = await res.json();
                if (!data.ok) {
                    scheduleNext(25000);
                    return;
                }

                errorCount = 0;
                const nuevaRevision = data.revision as string;

                if (!initializedRef.current) {
                    // Inicialización silenciosa: no emitir toast en el primer montaje
                    lastRevisionRef.current = nuevaRevision;
                    initializedRef.current = true;
                    scheduleNext(25000);
                    return;
                }

                // Si la revisión cambió respecto a la última conocida
                if (lastRevisionRef.current !== null && nuevaRevision !== lastRevisionRef.current) {
                    lastRevisionRef.current = nuevaRevision;

                    // Mostrar aviso sutil con sonner
                    toast.info("Actualización en tus postulaciones", {
                        description: "Tienes novedades recientes en tu proceso.",
                        action: {
                            label: "Ver",
                            onClick: () => router.push("/mis-postulaciones")
                        },
                        duration: 7000
                    });

                    // Refrescar Server Components activos suavemente
                    router.refresh();
                }

                scheduleNext(25000);

            } catch (err: any) {
                if (err?.name === "AbortError") return;
                errorCount++;
                const backoff = Math.min(60000, 25000 + errorCount * 5000);
                scheduleNext(backoff);
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                isTabVisible = false;
                if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
                if (abortControllerRef.current) abortControllerRef.current.abort();
            } else {
                isTabVisible = true;
                checkVersion(); // Sincronización inmediata al volver
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        checkVersion();

        return () => {
            isMounted = false;
            if (timeoutIdRef.current) clearTimeout(timeoutIdRef.current);
            if (abortControllerRef.current) abortControllerRef.current.abort();
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [router]);
}
