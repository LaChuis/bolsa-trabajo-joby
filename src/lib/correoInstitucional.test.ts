import { describe, expect, it } from "vitest";
import { validarCorreoInstitucional, correoEsInstitucional } from "./correoInstitucional";

describe("validarCorreoInstitucional", () => {
    it("acepta y normaliza correos válidos", () => {
        const resultado = validarCorreoInstitucional("  Maria.Perez@UTCHETUMAL.EDU.MX  ");
        expect(resultado).toEqual({ ok: true, correoNormalizado: "maria.perez@utchetumal.edu.mx" });
    });

    it("rechaza correos de otros dominios", () => {
        const resultado = validarCorreoInstitucional("usuario@ejemplo.com");
        expect(resultado.ok).toBe(false);
        if (!resultado.ok) {
            expect(resultado.mensaje).toMatch(/institucional/);
        }
    });

    it("rechaza entradas vacías o no string", () => {
        expect(validarCorreoInstitucional("").ok).toBe(false);
        expect(validarCorreoInstitucional(undefined).ok).toBe(false);
        expect(validarCorreoInstitucional(123).ok).toBe(false);
    });

    it("rechaza correos con espacios intermedios", () => {
        expect(validarCorreoInstitucional("maria perez@utchetumal.edu.mx").ok).toBe(false);
    });
});

describe("correoEsInstitucional", () => {
    it("acepta dominio correcto", () => {
        expect(correoEsInstitucional("user@utchetumal.edu.mx")).toBe(true);
    });

    it("rechaza otros dominios", () => {
        expect(correoEsInstitucional("user@utm.mx")).toBe(false);
    });
});
