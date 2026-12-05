"use client";

import { useEffect, useRef, useCallback } from "react";

interface UseChatSSEOptions {
    conversacionId: number | null;
    /** Se llama cuando el servidor empuja un evento de nuevo mensaje */
    onNuevoMensaje: (secuencia: number) => void;
    /** Se llama cuando el SSE reconecta después de una caída (para hacer catch-up) */
    onReconectado?: () => void;
    enabled?: boolean;
}

/**
 * Hook de Server-Sent Events para el chat.
 *
 * Filosofía: CERO polling. Solo el servidor habla cuando hay algo nuevo.
 * - Una conexión persistente SSE por conversación activa.
 * - Backoff exponencial al reconectar (1s → 2s → 4s → 8s → max 30s).
 * - Cierra la conexión cuando el tab se oculta (ahorra recursos del servidor).
 * - Reconecta con catch-up al volver al tab, para recuperar mensajes perdidos.
 * - Heartbeat `:` del servidor cada 25s mantiene la conexión viva en proxies.
 */
export function useChatSSE({
    conversacionId,
    onNuevoMensaje,
    onReconectado,
    enabled = true
}: UseChatSSEOptions) {
    const esRef = useRef<EventSource | null>(null);
    const retryRef = useRef(0);
    const retryTimerRef = useRef<NodeJS.Timeout | null>(null);
    const onMensajeRef = useRef(onNuevoMensaje);
    const onReconectadoRef = useRef(onReconectado);
    const esPrimeraConexionRef = useRef(true);

    // Mantener refs actualizadas sin recrear el effect
    useEffect(() => { onMensajeRef.current = onNuevoMensaje; }, [onNuevoMensaje]);
    useEffect(() => { onReconectadoRef.current = onReconectado; }, [onReconectado]);

    const cerrar = useCallback(() => {
        if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
        }
        if (esRef.current) {
            esRef.current.close();
            esRef.current = null;
        }
    }, []);

    const conectar = useCallback(() => {
        if (!conversacionId || !enabled) return;
        // No conectar si el tab está en segundo plano — ahorra una conexión en el servidor
        if (typeof document !== "undefined" && document.hidden) return;

        cerrar(); // Limpiar cualquier conexión previa

        const url = `/api/chat/stream?conversacionId=${conversacionId}`;
        const es = new EventSource(url);
        esRef.current = es;

        es.onopen = () => {
            retryRef.current = 0; // Reset backoff al conectar exitosamente

            // Si es reconexión (no la primera vez), pedir catch-up de mensajes perdidos
            if (!esPrimeraConexionRef.current) {
                onReconectadoRef.current?.();
            }
            esPrimeraConexionRef.current = false;
        };

        es.addEventListener("nuevo_mensaje", (e: MessageEvent) => {
            const secuencia = parseInt(e.data, 10);
            if (!isNaN(secuencia)) {
                onMensajeRef.current(secuencia);
            }
        });

        es.onerror = () => {
            // EventSource cerró por error — reconectar con backoff exponencial
            cerrar();

            const delay = Math.min(30000, 1000 * Math.pow(2, retryRef.current));
            retryRef.current = Math.min(retryRef.current + 1, 5);

            retryTimerRef.current = setTimeout(conectar, delay);
        };
    }, [conversacionId, enabled, cerrar]);

    useEffect(() => {
        if (!enabled || !conversacionId) {
            cerrar();
            return;
        }

        esPrimeraConexionRef.current = true;
        conectar();

        // Gestión de visibilidad del tab
        const handleVisibility = () => {
            if (document.hidden) {
                // Tab oculto → cerrar SSE (no necesitamos recibir eventos en background)
                cerrar();
            } else {
                // Tab vuelve al foco → reconectar (onReconectado hará el catch-up)
                esPrimeraConexionRef.current = false; // Forzar catch-up al reconectar
                conectar();
            }
        };

        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibility);
            cerrar();
        };
    }, [conversacionId, enabled, conectar, cerrar]);
}
