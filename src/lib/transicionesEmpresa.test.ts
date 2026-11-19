import { describe, expect, it } from "vitest";
import { EstatusEmpresa } from "@prisma/client";
import {
    TRANSICIONES_PERMITIDAS,
    empresaEditaPerfilPublico,
    empresaEditable,
    esTransicionValida,
    exigePerfilPublicoCompleto,
} from "./transicionesEmpresa";

describe("transicionesEmpresa", () => {
    const estados = Object.values(EstatusEmpresa);
    const actores = ["EMPRESA", "ADMIN"] as const;
    const matrizAcordada = [
        "EMPRESA:SIN_ENVIAR:PENDIENTE",
        "EMPRESA:REQUIERE_CAMBIOS:PENDIENTE",
        "ADMIN:PENDIENTE:REQUIERE_CAMBIOS",
        "ADMIN:PENDIENTE:APROBADA",
        "ADMIN:PENDIENTE:RECHAZADA",
        "ADMIN:APROBADA:REQUIERE_CAMBIOS",
        "ADMIN:APROBADA:SUSPENDIDA",
        "ADMIN:RECHAZADA:PENDIENTE",
        "ADMIN:SUSPENDIDA:PENDIENTE",
    ];

    it.each(actores)("comprueba toda la matriz D-05 para %s", (actor) => {
        for (const desde of estados) {
            for (const hacia of estados) {
                expect(esTransicionValida(desde, hacia, actor)).toBe(
                    matrizAcordada.includes(`${actor}:${desde}:${hacia}`),
                );
            }
        }
    });

    it("rechaza transiciones no permitidas", () => {
        expect(esTransicionValida("SIN_ENVIAR", "APROBADA", "EMPRESA")).toBe(false);
        expect(esTransicionValida("PENDIENTE", "APROBADA", "EMPRESA")).toBe(false);
        expect(esTransicionValida("RECHAZADA", "APROBADA", "ADMIN")).toBe(false);
    });

    it("permite las transiciones acordadas en D-05", () => {
        expect(esTransicionValida("SIN_ENVIAR", "PENDIENTE", "EMPRESA")).toBe(true);
        expect(esTransicionValida("REQUIERE_CAMBIOS", "PENDIENTE", "EMPRESA")).toBe(true);
        expect(esTransicionValida("PENDIENTE", "APROBADA", "ADMIN")).toBe(true);
        expect(esTransicionValida("PENDIENTE", "RECHAZADA", "ADMIN")).toBe(true);
        expect(esTransicionValida("APROBADA", "REQUIERE_CAMBIOS", "ADMIN")).toBe(true);
        expect(esTransicionValida("APROBADA", "SUSPENDIDA", "ADMIN")).toBe(true);
        expect(esTransicionValida("RECHAZADA", "PENDIENTE", "ADMIN")).toBe(true);
        expect(esTransicionValida("SUSPENDIDA", "PENDIENTE", "ADMIN")).toBe(true);
    });

    it("marca como editables los estados SIN_ENVIAR, REQUIERE_CAMBIOS y PENDIENTE", () => {
        expect(empresaEditable(EstatusEmpresa.SIN_ENVIAR)).toBe(true);
        expect(empresaEditable(EstatusEmpresa.REQUIERE_CAMBIOS)).toBe(true);
        expect(empresaEditable(EstatusEmpresa.PENDIENTE)).toBe(true);
        expect(empresaEditable(EstatusEmpresa.APROBADA)).toBe(false);
        expect(empresaEditable(EstatusEmpresa.RECHAZADA)).toBe(false);
        expect(empresaEditable(EstatusEmpresa.SUSPENDIDA)).toBe(false);
    });

    it("RN-EMP-11 la aprobada edita su perfil público, pero no sus datos de verificación (DEC-017)", () => {
        expect(estados.filter(empresaEditaPerfilPublico)).toEqual(["SIN_ENVIAR", "PENDIENTE", "REQUIERE_CAMBIOS", "APROBADA"]);
        expect(empresaEditable(EstatusEmpresa.APROBADA)).toBe(false);
        expect(empresaEditaPerfilPublico(EstatusEmpresa.RECHAZADA)).toBe(false);
        expect(empresaEditaPerfilPublico(EstatusEmpresa.SUSPENDIDA)).toBe(false);
    });

    it("RN-EMP-11 solo a la aprobada se le exigen logo, descripción y una foto (DEC-017, DEC-070)", () => {
        expect(estados.filter(exigePerfilPublicoCompleto)).toEqual(["APROBADA"]);
    });

    it("incluye exactamente nueve transiciones acordadas", () => {
        expect(TRANSICIONES_PERMITIDAS).toHaveLength(9);
    });
});
