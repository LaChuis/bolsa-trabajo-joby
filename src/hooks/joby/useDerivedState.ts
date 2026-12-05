import * as React from "react";

/**
 * Sincroniza un `useState` cuando la prop/fuente cambia de referencia, usando el patrón
 * compare-during-render de React. Esto evita copiar datos del servidor en estado local de
 * forma descontrolada, sin disparar renders extra por cada cambio de referencia de array.
 *
 * Regla de oro: úsese sólo cuando la fuente ES un prop del servidor (read-only) y el estado
 * local guarda una proyección/derivación (e.g. filtrar). Si el usuario también muta el
 * estado local, la próxima vez que cambie la fuente, la mutación local se preserva sólo
 * mientras la referencia de la fuente no cambie.
 *
 * @param source Array/objeto fuente (e.g. prop del Server Component).
 * @param derive Función pura que deriva el estado local desde la fuente.
 */
export function useDerivedState<T, S>(
    source: T,
    derive: (source: T) => S
): [S, (next: S | ((prev: S) => S)) => void] {
    const [state, setState] = React.useState<S>(() => derive(source));
    const [lastSource, setLastSource] = React.useState(source);

    if (source !== lastSource) {
        setLastSource(source);
        setState(derive(source));
    }

    return [state, setState];
}
