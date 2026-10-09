"use client";

import { useEffect, useState } from "react";

/**
 * Hook que devuelve múltiples valores debounceados en un SOLO timer compartido.
 *
 * A diferencia de llamar a `useDebouncedValue` N veces (que crea N timers
 * independientes y agenda N `requestAnimationFrame`s), este hook debouncea todos
 * los valores juntos, reduciendo el trabajo de scheduling y la presión sobre
 * el reconciliador de React.
 *
 * @param values - Objeto con los valores a debounce.
 * @param delay - Milisegundos a esperar (default 400ms).
 */
export function useDebouncedObject<T extends Record<string, unknown>>(
    values: T,
    delay: number = 400
): T {
    const [debounced, setDebounced] = useState<T>(values);

    useEffect(() => {
        const id = setTimeout(() => setDebounced(values), delay);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(values), delay]);

    return debounced;
}