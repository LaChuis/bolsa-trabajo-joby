"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDebouncedCallback } from "./useDebouncedCallback";

export type AutoSaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

export interface UseAutoSaveOptions<T> {
    /** Función que ejecuta el guardado (debe devolver Promise). */
    save: (data: T) => Promise<{ success: boolean; error?: string }>;
    /** Milisegundos de inactividad antes de disparar el guardado. Default 3000. */
    delay?: number;
    /** Datos que se van a guardar. */
    data: T;
    /** Habilita/deshabilita el auto-save. */
    enabled?: boolean;
}

export interface UseAutoSaveReturn {
    status: AutoSaveStatus;
    /** true si hay cambios sin guardar. */
    hasUnsavedChanges: boolean;
    /** Fuerza un guardado inmediato. */
    saveNow: () => Promise<void>;
    /** Resetea el estado a idle (sin cambios). */
    reset: () => void;
    /**
     * Marca el estado como "listo para autoguardar". Llamar después de cargar los
     * datos iniciales. Hasta que se llame, los cambios de `data` no disparan auto-save.
     */
    markReady: () => void;
}

/**
 * Hook de auto-save con debounce y tracking de estado visual.
 *
 * Flujo:
 * - status: "idle" → "pending" (cambios detectados) → "saving" → "saved" / "error"
 * - hasUnsavedChanges: true mientras hay cambios sin persistir
 *
 * Para evitar auto-saves espurios al cargar datos por primera vez, el componente
 * debe llamar a `markReady()` una vez los datos estén listos para edición.
 *
 * Pensado para el Magic CV Builder: detecta cambios en los datos, espera `delay` ms
 * de inactividad y dispara `save(data)` automáticamente.
 */
export function useAutoSave<T>({
    save,
    delay = 3000,
    data,
    enabled = true,
}: UseAutoSaveOptions<T>): UseAutoSaveReturn {
    const [status, setStatus] = useState<AutoSaveStatus>("idle");
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const dataRef = useRef(data);
    const isMountedRef = useRef(true);
    const readyRef = useRef(false);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const latestDataRef = useRef(data);
    useEffect(() => {
        latestDataRef.current = data;
    }, [data]);

    const performSave = useCallback(async () => {
        if (!enabled) return;
        if (isMountedRef.current) setStatus("saving");
        try {
            const res = await save(dataRef.current);
            if (!isMountedRef.current) return;
            if (res.success) {
                setStatus("saved");
                setHasUnsavedChanges(false);
                setTimeout(() => {
                    if (isMountedRef.current) setStatus("idle");
                }, 2200);
            } else {
                setStatus("error");
                setHasUnsavedChanges(true);
            }
        } catch {
            if (isMountedRef.current) {
                setStatus("error");
                setHasUnsavedChanges(true);
            }
        }
    }, [save, enabled]);

    const debouncedSave = useDebouncedCallback(performSave, delay);

    useEffect(() => {
        if (!enabled) return;
        if (!readyRef.current) return; // Aún no listo, ignorar cambios iniciales
        if (dataRef.current === data) return;
        dataRef.current = data;
        setHasUnsavedChanges(true);
        setStatus("pending");
        debouncedSave();
    }, [data, enabled, debouncedSave]);

    const saveNow = useCallback(async () => {
        await performSave();
    }, [performSave]);

    const reset = useCallback(() => {
        setStatus("idle");
        setHasUnsavedChanges(false);
    }, []);

    const markReady = useCallback(() => {
        readyRef.current = true;
        dataRef.current = latestDataRef.current; // sincronizar baseline para no contar el set inicial
    }, []);

    return { status, hasUnsavedChanges, saveNow, reset, markReady };
}
