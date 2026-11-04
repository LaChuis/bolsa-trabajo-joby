import { afterEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

import { signSessionToken, verifySessionToken } from "./session";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("signSessionToken / verifySessionToken", () => {
    it("RN-CTA-15 firma y verifica la sesión con SESSION_SECRET", async () => {
        const token = await signSessionToken(7);
        await expect(verifySessionToken(token)).resolves.toMatchObject({ userId: 7 });
    });

    it.each([undefined, "", "  "])(
        "RN-CTA-15 no firma sesiones si SESSION_SECRET falta (%j): no hay clave de respaldo",
        async (valor) => {
            vi.stubEnv("SESSION_SECRET", valor);
            await expect(signSessionToken(1)).rejects.toThrow("Falta la variable de entorno SESSION_SECRET");
        },
    );

    it("RN-CTA-15 sin SESSION_SECRET la verificación falla en vez de tratar el token como sesión nula", async () => {
        const token = await signSessionToken(1);
        vi.stubEnv("SESSION_SECRET", undefined);
        await expect(verifySessionToken(token)).rejects.toThrow("SESSION_SECRET");
    });

    it("RN-CTA-15 un token firmado con POSTULAR_INTENT_SECRET no es una sesión válida", async () => {
        const clave = new TextEncoder().encode(process.env.POSTULAR_INTENT_SECRET);
        const token = await new SignJWT({ userId: 1 })
            .setProtectedHeader({ alg: "HS256" })
            .setIssuedAt()
            .setExpirationTime("7d")
            .sign(clave);
        await expect(verifySessionToken(token)).resolves.toBeNull();
    });
});
