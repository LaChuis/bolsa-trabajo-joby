import { prisma } from "@/lib/prisma";
import { procesarOutboxEventos } from "@/lib/notificaciones/outboxProcessor";
import { expirarReservasVencidas } from "@/lib/postulaciones/expirarReservas";
import { procesarLoteCierreVacante } from "@/lib/trabajos/procesarCierreVacante";
import {
    recorrerPorLotes, resultadoVacio, type ContextoTrabajo, type Presupuesto, type ResultadoElemento,
    type ResultadoTrabajo,
} from "./lotes";

/** Máximo que acepta `procesarLoteCierreVacante` por llamada. */
const LOTE_CIERRE = 25;
/** Máximo que aceptan `procesarOutboxEventos` y `expirarReservasVencidas` por llamada. */
const LOTE_COLA = 100;

type LoteCola = { procesados: number; omitidos: number; fallidos: number; diferidos?: number };
export type ResultadoCorreos = ResultadoTrabajo & { diferidos?: number };

/**
 * Pide lotes a una cola existente hasta vaciarla. `sigue` decide si vale la pena pedir otro: una cola
 * que no avanza no se vuelve a pedir en la misma corrida.
 */
async function vaciarCola(opciones: {
    trabajo: string;
    presupuesto: Presupuesto;
    tomarLote: () => Promise<LoteCola>;
    sigue: (lote: LoteCola) => boolean;
}): Promise<ResultadoCorreos> {
    const { trabajo, presupuesto, tomarLote, sigue } = opciones;
    const resultado: ResultadoCorreos = resultadoVacio();
    for (;;) {
        if (presupuesto.agotado()) return { ...resultado, incompleto: true };
        let lote: LoteCola;
        try {
            lote = await tomarLote();
        } catch (error) {
            console.error(`[tarea-diaria] ${trabajo}: no se pudo procesar el lote`, error);
            return { ...resultado, incompleto: true, error: "No se pudo procesar la cola." };
        }
        resultado.procesados += lote.procesados;
        resultado.omitidos += lote.omitidos;
        resultado.fallidos += lote.fallidos;
        if (lote.diferidos !== undefined) resultado.diferidos = (resultado.diferidos ?? 0) + lote.diferidos;
        if (!sigue(lote)) return resultado;
    }
}

function loteCompleto(lote: LoteCola): boolean {
    return lote.procesados + lote.omitidos + lote.fallidos + (lote.diferidos ?? 0) >= LOTE_COLA;
}

/**
 * RN-NOT-09: envía y reintenta los correos de la cola. Un correo que falla vuelve a la cola con al
 * menos 3 minutos de espera, así que esta corrida no lo repite: lo reintenta la siguiente.
 */
export async function reintentarCorreos({ presupuesto }: ContextoTrabajo): Promise<ResultadoCorreos> {
    return vaciarCola({
        trabajo: "correos",
        presupuesto,
        tomarLote: async () => {
            const lote = await procesarOutboxEventos(LOTE_COLA);
            return { procesados: lote.procesados, omitidos: lote.omitidos, fallidos: lote.errores, diferidos: lote.diferidos };
        },
        sigue: loteCompleto,
    });
}

/** Vence las reservas de plaza sin respuesta. KAN-41 retira este trabajo junto con las reservas. */
export async function vencerReservas({ presupuesto }: ContextoTrabajo): Promise<ResultadoTrabajo> {
    return vaciarCola({
        trabajo: "reservasVencidas",
        presupuesto,
        tomarLote: async () => {
            const lote = await expirarReservasVencidas(LOTE_COLA);
            return { procesados: lote.expiradas, omitidos: lote.omitidas, fallidos: lote.errores };
        },
        // Una reserva que falla sigue vencida: sin avance, otro lote traería las mismas.
        sigue: (lote) => loteCompleto(lote) && lote.procesados > 0,
    });
}

async function completarTrabajoCierre(trabajoId: number, presupuesto: Presupuesto): Promise<ResultadoElemento> {
    for (;;) {
        if (presupuesto.agotado()) return "pausado";
        const lote = await procesarLoteCierreVacante(LOTE_CIERRE, trabajoId);
        if (lote.error) throw new Error(lote.error);
        if (lote.finalizado) return "procesado";
        // Lo tiene otra corrida o solo quedan postulaciones en su gracia: se retoma en la siguiente.
        if (lote.procesados === 0 && !lote.cursor) return "omitido";
    }
}

/** Termina los cierres de convocatoria encolados (cupo cubierto y empresa desactivada), sin tope de 25. «Cerrar vacante» ya no encola (KAN-50). */
export async function procesarCierresPorLotes({ presupuesto }: ContextoTrabajo): Promise<ResultadoTrabajo> {
    return recorrerPorLotes({
        trabajo: "cierresPorLotes",
        presupuesto,
        buscarLote: (despuesDeId, tamano) => prisma.trabajoCierre.findMany({
            where: { id: { gt: despuesDeId }, estado: { in: ["PENDIENTE", "EN_PROCESO"] } },
            select: { id: true },
            orderBy: { id: "asc" },
            take: tamano,
        }),
        procesar: ({ id }) => completarTrabajoCierre(id, presupuesto),
    });
}
