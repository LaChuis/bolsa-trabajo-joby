import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

// Clave secreta para firmar la cookie
const secretKey = process.env.SESSION_SECRET || "joby-utch-secure-jwt-secret-key-2026";
if (!process.env.SESSION_SECRET && process.env.NODE_ENV === "production") {
    console.warn("ADVERTENCIA DE SEGURIDAD: SESSION_SECRET no está definido en variables de entorno. Usando clave de respaldo.");
}
const encodedKey = new TextEncoder().encode(secretKey);


// Firma un token de sesión reutilizable en web (cookie) y móvil (Bearer).
export async function signSessionToken(userId: number) {
    return new SignJWT({ userId })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(encodedKey);
}

// Verifica un token crudo sin tocar cookies/headers. Retorna null si es inválido.
export async function verifySessionToken(token: string) {
    try {
        const { payload } = await jwtVerify(token, encodedKey, {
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