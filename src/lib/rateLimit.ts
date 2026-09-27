interface Bucket {
    tokens: number;
    lastRefillMs: number;
}

interface RateLimitConfig {
    capacidad: number;
    refillPorSegundo: number;
}

const buckets = new Map<string, Bucket>();

const DEFAULT_CONFIG: RateLimitConfig = {
    capacidad: 30,
    refillPorSegundo: 30 / 60,
};

const ACTIONS: Record<string, RateLimitConfig> = {
    "reaccion": { capacidad: 30, refillPorSegundo: 30 / 60 },
    "comentario": { capacidad: 10, refillPorSegundo: 10 / 60 },
    "seguimiento": { capacidad: 20, refillPorSegundo: 20 / 60 },
    "reporte": { capacidad: 5, refillPorSegundo: 5 / 60 },
};

export interface RateLimitResult {
    permitido: boolean;
    restantes: number;
    reintentarEnSegundos: number;
}

export function checkRateLimit(usuarioId: number, accion: string): RateLimitResult {
    const config = ACTIONS[accion] ?? DEFAULT_CONFIG;
    const key = `${accion}:${usuarioId}`;
    const ahora = Date.now();

    let bucket = buckets.get(key);
    if (!bucket) {
        bucket = { tokens: config.capacidad, lastRefillMs: ahora };
        buckets.set(key, bucket);
    }

    const elapsedSec = (ahora - bucket.lastRefillMs) / 1000;
    const refill = elapsedSec * config.refillPorSegundo;
    bucket.tokens = Math.min(config.capacidad, bucket.tokens + refill);
    bucket.lastRefillMs = ahora;

    if (bucket.tokens >= 1) {
        bucket.tokens -= 1;
        return {
            permitido: true,
            restantes: Math.floor(bucket.tokens),
            reintentarEnSegundos: 0,
        };
    }

    const deficit = 1 - bucket.tokens;
    const reintentarEnSegundos = Math.ceil(deficit / config.refillPorSegundo);
    return {
        permitido: false,
        restantes: 0,
        reintentarEnSegundos,
    };
}

const MAX_BUCKETS = 10000;

export function limpiarBucketsAntiguos(maxEdadMs = 30 * 60 * 1000): void {
    if (buckets.size <= MAX_BUCKETS) return;
    const cutoff = Date.now() - maxEdadMs;
    for (const [key, bucket] of buckets) {
        if (bucket.lastRefillMs < cutoff) {
            buckets.delete(key);
        }
    }
}
