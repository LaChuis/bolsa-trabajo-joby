import { describe, expect, it } from "vitest";
import { esRutaInternaPermitida } from "./intentPostulacion";

describe("esRutaInternaPermitida", () => {
    it("acepta rutas internas de vacante y empresa", () => {
        expect(esRutaInternaPermitida("/v/abc123")).toBe(true);
        expect(esRutaInternaPermitida("/e/abc123?vacante=xyz")).toBe(true);
        expect(esRutaInternaPermitida("/perfil-publico-empresa/abc?vacante=xyz&algo=1")).toBe(true);
    });

    it("rechaza rutas externas o esquemas diferentes", () => {
        expect(esRutaInternaPermitida("https://otro.com/v/abc")).toBe(false);
        expect(esRutaInternaPermitida("//otro.com/v/abc")).toBe(false);
        expect(esRutaInternaPermitida("/login")).toBe(false);
        expect(esRutaInternaPermitida("/registro?redirect=/v/abc")).toBe(false);
        expect(esRutaInternaPermitida("")).toBe(false);
    });

    it("rechaza entradas demasiado largas", () => {
        const rutaLarga = "/v/" + "a".repeat(600);
        expect(esRutaInternaPermitida(rutaLarga)).toBe(false);
    });
});
