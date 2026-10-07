"use client";

import { useEffect, useRef, useState } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { Network } from "@capacitor/network";

export interface UseOnlineStatusReturn {
    /** `true` cuando el dispositivo tiene conexión a internet. */
    isOnline: boolean;
    /**
     * `true` durante unos segundos justo después de reconectarse. Útil para
     * mostrar un toast de "Conexión restaurada" sin parpadear.
     */
    justReconnected: boolean;
}

/**
 * Hook que combina `navigator.onLine` (web) con el plugin nativo
 * `@capacitor/network` (cuando la app corre dentro del WebView de Capacitor).
 *
 * ¿Por qué ambos?
 * - En el navegador, los eventos `online`/`offline` del window son suficientes.
 * - En el WebView de Capacitor (Android), `navigator.onLine` puede reportar
 *   `true` aunque no haya WiFi ni datos — el plugin nativo es la señal real.
 *
 * Devuelve `isOnline` (estado estable) y `justReconnected` (pulso de ~3s tras
 * recuperar la conexión, ideal para disparar un toast).
 */
export function useOnlineStatus(): UseOnlineStatusReturn {
    const [isOnline, setIsOnline] = useState(true);
    const [justReconnected, setJustReconnected] = useState(false);
    const reconnectedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (typeof window === "undefined") return;

        const flagReconnected = () => {
            if (reconnectedTimerRef.current) clearTimeout(reconnectedTimerRef.current);
            setJustReconnected(true);
            reconnectedTimerRef.current = setTimeout(() => setJustReconnected(false), 3000);
        };

        const handleOffline = () => setIsOnline(false);
        const handleOnline = () => {
            setIsOnline(true);
            flagReconnected();
        };

        // App nativa (Capacitor) → plugin @capacitor/network (más fiable).
        if (Capacitor.isNativePlatform()) {
            let handle: PluginListenerHandle | undefined;
            let cancelled = false;

            Network.getStatus()
                .then(status => {
                    if (cancelled) return;
                    setIsOnline(status.connected);
                })
                .catch(() => {
                    /* si falla, asumimos online (no romper UI) */
                });

            Network.addListener("networkStatusChange", status => {
                const wasOffline = !isOnline;
                setIsOnline(status.connected);
                if (status.connected && wasOffline) flagReconnected();
            })
                .then(h => {
                    if (cancelled) {
                        h.remove();
                    } else {
                        handle = h;
                    }
                })
                .catch(() => {
                    /* silencio: el plugin puede no estar disponible */
                });

            return () => {
                cancelled = true;
                if (reconnectedTimerRef.current) clearTimeout(reconnectedTimerRef.current);
                if (handle) handle.remove();
            };
        }

        // Web → eventos nativos del navegador.
        setIsOnline(navigator.onLine);

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);

        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
            if (reconnectedTimerRef.current) clearTimeout(reconnectedTimerRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return { isOnline, justReconnected };
}
