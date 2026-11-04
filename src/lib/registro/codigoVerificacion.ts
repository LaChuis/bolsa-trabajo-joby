import { randomInt } from "node:crypto";
import { Prisma, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { crearEnlaceVerificacion } from "./accesoPendiente";
import { codigoVencido } from "./registroPendiente";

// Código de verificación del correo (RN-CTA-04, DEC-007): 6 dígitos, vence a los 15 minutos y deja de
// servir al quinto intento fallido. Un código nuevo vuelve a dar 5 intentos; para pedirlo se respeta la
// espera de reenvío. El login ya no reinicia nada de esto (HZ-06).

export const MINUTOS_CODIGO = 15;
export const MAX_INTENTOS_CODIGO = 5;

/** Espera escalonada entre reenvíos: 1 min → 5 min → 15 min → 1 h → bloqueado. */
const ESPERAS_REENVIO_MS = [1, 5, 15, 60].map((minutos) => minutos * 60_000);

export const REENVIOS_AGOTADOS =
    "Has excedido el número máximo de reenvíos de código de seguridad. Tu solicitud ha sido bloqueada por seguridad.";
export const CODIGO_AGOTADO = "El código dejó de servir después de 5 intentos. Pide uno nuevo.";
export const CODIGO_VENCIDO = "El código ha expirado. Solicita uno nuevo.";

/** Espera antes del siguiente reenvío, según los reenvíos ya hechos; `null` si ya no hay más. */
export function esperaDeReenvioMs(intentosReenvio: number): number | null {
    return ESPERAS_REENVIO_MS[intentosReenvio] ?? null;
}

/** Segundos que faltan para poder pedir otro código: 0 si ya se puede, `null` si los reenvíos se agotaron. */
export function segundosParaReenviar(
    usuario: Pick<User, "intentos_reenvio" | "ultimo_reenvio_at">,
    ahora = new Date(),
): number | null {
    const espera = esperaDeReenvioMs(usuario.intentos_reenvio);
    if (espera === null) return null;
    if (!usuario.ultimo_reenvio_at) return 0;
    const faltanMs = espera - (ahora.getTime() - usuario.ultimo_reenvio_at.getTime());
    return faltanMs > 0 ? Math.ceil(faltanMs / 1000) : 0;
}

/** Datos de un código recién generado, para el registro y para cada reenvío. */
export function nuevoCodigo(ahora = new Date()) {
    return {
        otpCode: randomInt(100_000, 1_000_000).toString(),
        otpExpiresAt: new Date(ahora.getTime() + MINUTOS_CODIGO * 60_000),
        intentos_otp_fallidos: 0,
    };
}

/** El código sigue vigente y le quedan intentos. Solo decide si hace falta reenviar. */
export function codigoUtilizable(
    usuario: Pick<User, "otpCode" | "otpExpiresAt" | "intentos_otp_fallidos">,
    ahora = new Date(),
): boolean {
    return Boolean(usuario.otpCode) && !codigoVencido(usuario.otpExpiresAt, ahora) &&
        usuario.intentos_otp_fallidos < MAX_INTENTOS_CODIGO;
}

export type ResultadoReenvio =
    | { ok: true }
    | { ok: false; error: string; tiempo_restante?: number; bloqueado?: boolean; yaEnviado?: boolean };

/**
 * Genera y envía un código nuevo al dueño del registro, con la espera escalonada. La actualización solo
 * pasa si nadie reenvió mientras tanto (doble clic, otra pestaña), así la espera vale también en paralelo.
 */
export async function reenviarCodigo(usuario: User): Promise<ResultadoReenvio> {
    const ahora = new Date();
    const segundos = segundosParaReenviar(usuario, ahora);
    if (segundos === null) return { ok: false, bloqueado: true, error: REENVIOS_AGOTADOS };
    if (segundos > 0) {
        return { ok: false, tiempo_restante: segundos, error: `Debes esperar ${segundos} segundos antes de solicitar otro código.` };
    }

    const codigo = nuevoCodigo(ahora);
    const { count } = await prisma.user.updateMany({
        where: {
            id: usuario.id,
            verifiedAt: null,
            intentos_reenvio: usuario.intentos_reenvio,
            ultimo_reenvio_at: usuario.ultimo_reenvio_at,
        },
        data: { ...codigo, ultimo_reenvio_at: ahora, intentos_reenvio: { increment: 1 } },
    });
    if (count !== 1) return { ok: false, yaEnviado: true, error: "Ya te enviamos un código nuevo. Revisa tu correo." };

    const envio = await sendEmail({
        to: usuario.correo,
        subject: "Tu nuevo código de verificación - Joby",
        title: "Verifica tu identidad",
        message: `Detectamos un intento de registro o acceso a tu cuenta. Para continuar de forma segura, por favor ingresa este código de 6 dígitos:\n\n${codigo.otpCode}\n\nEste código expira automáticamente en ${MINUTOS_CODIGO} minutos.`,
        buttonText: "Ir a verificar mi cuenta",
        buttonUrl: await crearEnlaceVerificacion(usuario),
        type: "SUCCESS",
    });
    if (!envio.success) {
        console.error("No se pudo enviar el código de verificación:", envio.error);
        return { ok: false, error: "No se pudo enviar el correo. Intenta de nuevo en unos minutos." };
    }
    return { ok: true };
}

export type ResultadoCodigo =
    | { ok: true }
    | { ok: false; error: string; agotado?: boolean; vencido?: boolean; incorrecto?: boolean };

/**
 * Revisa un código y, si es correcto, verifica la cuenta. Cada intento se cuenta antes de comparar.
 * PostgreSQL vuelve a evaluar la condición al tomar el candado de la fila, así que ni con intentos en
 * paralelo pasan más de 5.
 */
export async function comprobarCodigo(usuario: Pick<User, "id" | "otpCode" | "otpExpiresAt">, codigo: string): Promise<ResultadoCodigo> {
    const ahora = new Date();
    if (!usuario.otpCode || codigoVencido(usuario.otpExpiresAt, ahora)) return { ok: false, vencido: true, error: CODIGO_VENCIDO };

    let actual: Pick<User, "otpCode" | "otpExpiresAt" | "intentos_otp_fallidos">;
    try {
        actual = await prisma.user.update({
            where: { id: usuario.id, verifiedAt: null, intentos_otp_fallidos: { lt: MAX_INTENTOS_CODIGO } },
            data: { intentos_otp_fallidos: { increment: 1 } },
            select: { otpCode: true, otpExpiresAt: true, intentos_otp_fallidos: true },
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
            return { ok: false, agotado: true, error: CODIGO_AGOTADO };
        }
        throw error;
    }

    if (!actual.otpCode || codigoVencido(actual.otpExpiresAt, ahora)) return { ok: false, vencido: true, error: CODIGO_VENCIDO };
    if (actual.otpCode !== codigo) {
        const restantes = MAX_INTENTOS_CODIGO - actual.intentos_otp_fallidos;
        if (restantes <= 0) return { ok: false, agotado: true, error: CODIGO_AGOTADO };
        return {
            ok: false,
            incorrecto: true,
            error: `El código es incorrecto. Te ${restantes === 1 ? "queda 1 intento" : `quedan ${restantes} intentos`}.`,
        };
    }

    const { count } = await prisma.user.updateMany({
        where: { id: usuario.id, verifiedAt: null, otpCode: codigo },
        data: {
            verifiedAt: ahora,
            otpCode: null,
            otpExpiresAt: null,
            intentos_reenvio: 0,
            ultimo_reenvio_at: null,
            intentos_otp_fallidos: 0,
        },
    });
    if (count !== 1) return { ok: false, vencido: true, error: CODIGO_VENCIDO };
    return { ok: true };
}
