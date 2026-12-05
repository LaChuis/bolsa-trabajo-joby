"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Hook que devuelve una función debounced. Útil para auto-save y operaciones
 * que se disparan频繁 (cada keystroke) pero solo deben ejecutarse tras inactividad.
 *
 * @param callback - Función a invocar tras el debounce
 * @param delay - Milisegundos a esperar (default 500ms)
 */
export function useDebouncedCallback<TArgs extends unknown[]>(
    callback: (...args: TArgs) => void,
    delay: number = 500
): (...args: TArgs) => void {
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const callbackRef = useRef(callback);

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    return useCallback((...args: TArgs) => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
            callbackRef.current(...args);
        }, delay);
    }, [delay]);
}
