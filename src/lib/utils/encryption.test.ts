import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptId, encryptId } from "./encryption";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("encryptId / decryptId", () => {
    it("RN-CTA-15 cifra y descifra el id del perfil público con ENCRYPTION_KEY", () => {
        expect(decryptId(encryptId(42))).toBe(42);
    });

    it("devuelve null si el texto cifrado está manipulado", () => {
        expect(decryptId("no-es-un-id-cifrado")).toBeNull();
    });

    it.each([undefined, ""])(
        "RN-CTA-15 no cifra si ENCRYPTION_KEY falta (%j): no hay clave de respaldo",
        (valor) => {
            vi.stubEnv("ENCRYPTION_KEY", valor);
            expect(() => encryptId(1)).toThrow("Falta la variable de entorno ENCRYPTION_KEY");
        },
    );

    it("RN-CTA-15 sin ENCRYPTION_KEY el descifrado falla en vez de tratar el enlace como inválido", () => {
        const cifrado = encryptId(1);
        vi.stubEnv("ENCRYPTION_KEY", undefined);
        expect(() => decryptId(cifrado)).toThrow("ENCRYPTION_KEY");
    });

    it("RN-CTA-15 rechaza una ENCRYPTION_KEY que no tiene 32 caracteres", () => {
        vi.stubEnv("ENCRYPTION_KEY", "clave-corta");
        expect(() => encryptId(1)).toThrow("ENCRYPTION_KEY debe tener exactamente 32 caracteres");
    });
});
