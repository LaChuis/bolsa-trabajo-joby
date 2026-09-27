export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
    accion?: string;
    usuarioId?: number;
    publicacionId?: number;
    comentarioId?: number;
    perfilId?: number;
    duracionMs?: number;
    [key: string]: unknown;
}

const ES_PRODUCCION = process.env.NODE_ENV === "production";

function serializar(nivel: LogLevel, mensaje: string, contexto?: LogContext): string {
    const timestamp = new Date().toISOString();
    const payload = {
        t: timestamp,
        lvl: nivel,
        msg: mensaje,
        ...(contexto ?? {}),
    };
    if (ES_PRODUCCION) {
        return JSON.stringify(payload);
    }
    const contextoStr = contexto && Object.keys(contexto).length > 0
        ? ` ${JSON.stringify(contexto)}`
        : "";
    return `[${timestamp}] ${nivel.toUpperCase()} ${mensaje}${contextoStr}`;
}

function normalizarError(arg: unknown): { ctx: LogContext | undefined } {
    if (arg === undefined || arg === null) return { ctx: undefined };
    if (arg instanceof Error) {
        return { ctx: { error: arg.message, stack: arg.stack } };
    }
    if (typeof arg === "object") {
        return { ctx: arg as LogContext };
    }
    return { ctx: { error: String(arg) } };
}

export const logger = {
    debug(mensaje: string, contexto?: LogContext): void {
        if (ES_PRODUCCION) return;
        console.log(serializar("debug", mensaje, contexto));
    },
    info(mensaje: string, contexto?: LogContext): void {
        console.log(serializar("info", mensaje, contexto));
    },
    warn(mensaje: string, contexto?: LogContext): void {
        console.warn(serializar("warn", mensaje, contexto));
    },
    error(mensaje: string, errorOContexto?: unknown): void {
        const { ctx } = normalizarError(errorOContexto);
        console.error(serializar("error", mensaje, ctx));
    },
};

export async function medir<T>(
    operacion: string,
    fn: () => Promise<T>,
    contextoExtra?: Omit<LogContext, "duracionMs">
): Promise<T> {
    const inicio = performance.now();
    try {
        const resultado = await fn();
        const duracion = Math.round(performance.now() - inicio);
        if (duracion > 500) {
            logger.warn(`Operación lenta: ${operacion}`, {
                ...(contextoExtra ?? {}),
                duracionMs: duracion,
            });
        } else if (!ES_PRODUCCION && duracion > 100) {
            logger.debug(`Operación: ${operacion}`, {
                ...(contextoExtra ?? {}),
                duracionMs: duracion,
            });
        }
        return resultado;
    } catch (err: any) {
        const duracion = Math.round(performance.now() - inicio);
        logger.error(`Operación fallida: ${operacion}`, {
            ...(contextoExtra ?? {}),
            duracionMs: duracion,
            error: err?.message ?? String(err),
        });
        throw err;
    }
}
