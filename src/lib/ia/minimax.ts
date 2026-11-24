// Cliente único de MiniMax para el CV con IA (RN-GEN-02, KAN-48). Las rutas ya no escriben en el registro la respuesta
// de la IA ni el cuerpo de un error: pueden repetir datos del CV (HZ-77).

export const URL_API_MINIMAX = "https://api.minimax.io/v1/chat/completions";
export const MODELO_MINIMAX = "MiniMax-M3";
// Las rutas declaran `maxDuration = 60` (lo permite cualquier plan de Vercel): la llamada debe caber con margen
const ESPERA_MAXIMA_MS = 50_000;

/**
 * MiniMax no respondió bien. `respondio` dice si contestó 2xx (vacío o sin JSON): esa llamada ya se cobró y cuenta como
 * uso. Si no contestó (red, tiempo agotado u otro estado), no cuenta.
 */
export class ErrorProveedorIa extends Error {
    readonly respondio: boolean;
    constructor(mensaje: string, respondio = false) {
        super(mensaje);
        this.name = "ErrorProveedorIa";
        this.respondio = respondio;
    }
}

export type MensajeIa = { role: "system" | "user" | "assistant"; content: unknown };

export interface RespuestaIa {
    texto: string;
    tokensEntrada: number;
    tokensSalida: number;
}

function enteroNoNegativo(valor: unknown): number {
    return typeof valor === "number" && Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) : 0;
}

export async function llamarMiniMax({ mensajes, temperatura = 0, maxTokens = 4096 }: {
    mensajes: MensajeIa[];
    temperatura?: number;
    maxTokens?: number;
}): Promise<RespuestaIa> {
    // Si falta MINIMAX_API_KEY se usa GEMINI_API_KEY, el nombre anterior (`.env.example`)
    const clave = (process.env.MINIMAX_API_KEY || process.env.GEMINI_API_KEY || "").trim();
    if (!clave) throw new ErrorProveedorIa("Falta MINIMAX_API_KEY.");
    const url = process.env.MINIMAX_API_URL?.trim() || URL_API_MINIMAX;

    let respuesta: Response;
    try {
        respuesta = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clave}` },
            body: JSON.stringify({ model: MODELO_MINIMAX, messages: mensajes, temperature: temperatura, max_tokens: maxTokens }),
            signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
        });
    } catch (error) {
        const tiempoAgotado = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        throw new ErrorProveedorIa(tiempoAgotado
            ? `MiniMax no respondió en ${ESPERA_MAXIMA_MS / 1000} segundos.`
            : "No se pudo conectar con MiniMax.");
    }
    if (!respuesta.ok) throw new ErrorProveedorIa(`MiniMax respondió ${respuesta.status}.`);

    let datos: { choices?: { message?: { content?: unknown } }[]; usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } };
    try {
        datos = await respuesta.json();
    } catch {
        throw new ErrorProveedorIa("MiniMax respondió sin JSON.", true);
    }
    const texto = datos.choices?.[0]?.message?.content;
    if (typeof texto !== "string" || !texto.trim()) throw new ErrorProveedorIa("MiniMax respondió sin texto.", true);
    return {
        texto,
        tokensEntrada: enteroNoNegativo(datos.usage?.prompt_tokens),
        tokensSalida: enteroNoNegativo(datos.usage?.completion_tokens),
    };
}

/** Quita el razonamiento (`<think>`), los bloques de código y lo que rodea al JSON de la respuesta. */
export function limpiarRespuestaJson(texto: string): string {
    let limpio = texto.trim();
    const finRazonamiento = limpio.indexOf("</think>");
    if (limpio.includes("<think>") && finRazonamiento !== -1) limpio = limpio.slice(finRazonamiento + "</think>".length).trim();
    if (limpio.startsWith("```json")) limpio = limpio.slice(7);
    else if (limpio.startsWith("```")) limpio = limpio.slice(3);
    if (limpio.endsWith("```")) limpio = limpio.slice(0, -3);
    limpio = limpio.trim();

    if (!limpio.startsWith("{") && !limpio.startsWith("[")) {
        const primeraLlave = limpio.indexOf("{");
        const ultimaLlave = limpio.lastIndexOf("}");
        if (primeraLlave !== -1 && ultimaLlave > primeraLlave) {
            limpio = limpio.slice(primeraLlave, ultimaLlave + 1);
        } else {
            const primerCorchete = limpio.indexOf("[");
            const ultimoCorchete = limpio.lastIndexOf("]");
            if (primerCorchete !== -1 && ultimoCorchete > primerCorchete) limpio = limpio.slice(primerCorchete, ultimoCorchete + 1);
        }
    }
    return limpio.trim();
}
