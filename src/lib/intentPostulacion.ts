import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const intentSecret =
    process.env.POSTULAR_INTENT_SECRET ||
    process.env.SESSION_SECRET ||
    "joby-utch-postular-intent-secret-key-2026";
if (!process.env.POSTULAR_INTENT_SECRET && !process.env.SESSION_SECRET && process.env.NODE_ENV === "production") {
    console.warn(
        "ADVERTENCIA DE SEGURIDAD: POSTULAR_INTENT_SECRET/SESSION_SECRET no están definidos. Se usa clave de respaldo.",
    );
}
const intentKey = new TextEncoder().encode(intentSecret);

const COOKIE = "postular_intent";
const MAX_AGE_SECONDS = 45 * 60;

const RUTAS_PERMITIDAS = /^\/(v|e|perfil-publico-empresa)\/[A-Za-z0-9_-]+(\?.*)?$/;

export type PostularIntentPayload = {
    vacanteId: number;
    redirect: string;
};

export async function crearIntencionPostular(payload: PostularIntentPayload): Promise<void> {
    const expiraEn = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
    const token = await new SignJWT({
        vacanteId: payload.vacanteId,
        redirect: payload.redirect,
    })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime(expiraEn)
        .sign(intentKey);

    const cookieStore = await cookies();
    cookieStore.set(COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: MAX_AGE_SECONDS,
        sameSite: "lax",
        path: "/",
    });
}

export async function leerIntencionPostular(): Promise<PostularIntentPayload | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE)?.value;
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, intentKey, { algorithms: ["HS256"] });
        const vacanteId = Number(payload.vacanteId);
        const redirect = typeof payload.redirect === "string" ? payload.redirect : "";
        if (!Number.isInteger(vacanteId) || vacanteId < 1) return null;
        if (!esRutaInternaPermitida(redirect)) return null;
        return { vacanteId, redirect };
    } catch (error) {
        console.warn("Intención de postulación inválida o expirada:", error);
        return null;
    }
}

export async function limpiarIntencionPostular(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE);
}

export function esRutaInternaPermitida(ruta: string): boolean {
    if (!ruta) return false;
    if (ruta.length > 512) return false;
    if (!ruta.startsWith("/")) return false;
    if (ruta.startsWith("//")) return false;
    return RUTAS_PERMITIDAS.test(ruta);
}
