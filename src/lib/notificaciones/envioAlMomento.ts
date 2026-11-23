import { after } from "next/server";
import { procesarOutboxEventos } from "@/lib/notificaciones/outboxProcessor";

// RN-NOT-01 (DEC-052, KAN-29): un correo que una acción guarda en la cola sale justo después de responderle al usuario,
// sin hacerlo esperar. Si falla, queda en la cola con su error y la tarea diaria lo reintenta.

const LOTE = 25;
const PRESUPUESTO_MS = 20_000;

/**
 * Manda los correos de la cola que ya pueden salir, por lotes, hasta vaciarla o agotar el tiempo. Un correo que falla
 * vuelve con al menos 3 minutos de espera, así que esta misma vuelta no lo repite. Lo que no alcance lo manda la tarea
 * diaria.
 */
export async function enviarCorreosEnCola(presupuestoMs = PRESUPUESTO_MS) {
    const fin = Date.now() + presupuestoMs;
    const total = { procesados: 0, omitidos: 0, errores: 0 };
    do {
        const lote = await procesarOutboxEventos(LOTE);
        total.procesados += lote.procesados;
        total.omitidos += lote.omitidos;
        total.errores += lote.errores;
        if (lote.procesados + lote.omitidos + lote.errores < LOTE) break;
    } while (Date.now() < fin);
    return total;
}

let enCurso: Promise<void> | null = null;
let otraVuelta = false;

/**
 * Una sola vuelta a la vez por instancia del servidor: un ciclo que encola 30 correos, o dos peticiones al mismo tiempo,
 * no abren 30 vueltas con sus conexiones a la base. Quien llega mientras hay una en curso pide otra al terminar (así
 * salen también sus correos) y espera a que acabe, para que la función siga viva hasta entonces.
 */
export function vaciarColaUnaVez(): Promise<void> {
    if (enCurso) {
        otraVuelta = true;
        return enCurso;
    }
    enCurso = (async () => {
        try {
            do {
                otraVuelta = false;
                await enviarCorreosEnCola();
            } while (otraVuelta);
        } catch (error) {
            console.error("[correo] No se pudo enviar la cola al momento; la tarea diaria lo reintenta.", error);
        } finally {
            enCurso = null;
        }
    })();
    return enCurso;
}

/**
 * Se llama junto a cada `outboxEvento.create`/`createMany`, también dentro de la transacción: `after()` corre cuando ya
 * se respondió, y para entonces la transacción terminó (si se deshizo, no hay nada nuevo que mandar). La tarea diaria no
 * lo usa: manda al final lo que encola.
 */
export function enviarCorreosAlMomento(): void {
    try {
        after(vaciarColaUnaVez);
    } catch {
        // Fuera de una petición (scripts, pruebas) `after()` no existe: estos correos los manda la tarea diaria
    }
}
