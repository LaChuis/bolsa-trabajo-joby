import { describe, expect, it } from "vitest";
import { destinoInterno, esRutaInterna } from "./rutaInterna";

describe("RN-CTA-09 solo rutas internas", () => {
    it.each(["/inicio", "/v/abc123", "/empresa/inicio?tab=1", "/perfil#datos"])("RN-CTA-09 acepta %s", (ruta) => {
        expect(esRutaInterna(ruta)).toBe(true);
    });

    it.each([
        "https://google.com",
        "//google.com",
        "/\\google.com",
        "/\t/google.com",
        "/\n/google.com",
        "javascript:alert(1)",
        "inicio",
        "",
        null,
        undefined,
        `/${"a".repeat(600)}`,
    ])("RN-CTA-09 rechaza %j", (ruta) => {
        expect(esRutaInterna(ruta)).toBe(false);
    });

    it("RN-CTA-09 cualquier otra dirección lleva al inicio del rol", () => {
        expect(destinoInterno("https://google.com", "/empresa/inicio")).toBe("/empresa/inicio");
        expect(destinoInterno(null, "/inicio")).toBe("/inicio");
        expect(destinoInterno("/v/abc", "/inicio")).toBe("/v/abc");
    });
});
