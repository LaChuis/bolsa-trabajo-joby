import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { getSecreto } from "@/lib/env";

// Clave para firmar la cookie de sesión. Es obligatoria y no tiene valor de respaldo (RN-CTA-15).
function getClaveSesion() {
    return new TextEncoder().encode(getSecreto("SESSION_SECRET"));
}

// Firma un token de sesión reutilizable en web (cookie) y móvil (Bearer).
export async function signSessionToken(userId: number) {
    return new SignJWT({ userId })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getClaveSesion());
}

// Verifica un token crudo sin tocar cookies/headers. Retorna null si es inválido.
// La clave se lee fuera del try: si falta SESSION_SECRET debe fallar, no pasar por sesión inválida.
export async function verifySessionToken(token: string) {
    const clave = getClaveSesion();
    try {
        const { payload } = await jwtVerify(token, clave, {
            algorithms: ["HS256"],
        });
        return payload as { userId: number };
    } catch {
        return null;
    }
}

// 1. Crear la sesión (Se llama cuando el login es exitoso)
export async function createSession(userId: number) {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 días

    const session = await signSessionToken(userId);

    //  SOLUCIÓN: Agregamos "await" antes de cookies()
    const cookieStore = await cookies();
    cookieStore.set("session", session, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        expires: expiresAt,
        sameSite: "lax",
        path: "/",
    });
}

// 2. Leer la sesión (Se llama en los Layouts para ver quién está conectado)
// Soporta web (cookie `session`) y app móvil (`Authorization: Bearer <token>`).
// En Route Handlers se puede pasar el `Request` para leer el header directamente.
//
// IMPORTANTE: no envolver cookies()/headers() en try/catch. Durante el
// prerender del build, Next lanza un error especial de bailout dinámico que
// DEBE propagarse; atraparlo convierte la página en estática y rompe el build.
export async function getSession(request?: Request) {
    const cookieStore = await cookies();
    let token = cookieStore.get("session")?.value;

    if (!token) {
        const authHeader = request
            ? request.headers.get("authorization")
            : (await headers()).get("authorization");
        if (authHeader?.toLowerCase().startsWith("bearer ")) {
            token = authHeader.slice(7).trim() || undefined;
        }
    }

    if (!token) return null;

    // Token inválido/expirado -> sesión nula (sin lanzar; verify nunca explota).
    return verifySessionToken(token);
}