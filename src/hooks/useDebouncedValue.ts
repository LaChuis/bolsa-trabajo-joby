"use client";

import { useEffect, useState } from "react";

/**
 * Hook que devuelve un valor debounced. Útil para retrasar operaciones pesadas
 * (como regenerar un PDF) hasta que el usuario deje de escribir/drag.
 *
 * @param value - Valor a debounce
 * @param delay - Milisegundos a esperar (default 400ms)
 */
export function useDebouncedValue<T>(value: T, delay: number = 400): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(id);
    }, [value, delay]);

    return debounced;
}
