import { verificarSecretosObligatorios } from "@/lib/env";

// Solo para el runtime de Node: `src/instrumentation.ts` lo importa de forma dinámica para que
// process.exit no llegue al bundle edge del middleware.
//
// Lanzar desde register() no basta: con ese error, `next start` dice "Ready", registra el error y
// responde 500 a todo sin detenerse (comprobado en Next 16.1). Por eso se termina el proceso.
export function detenerSiFaltanSecretos(): void {
    try {
        verificarSecretosObligatorios();
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    }
}
