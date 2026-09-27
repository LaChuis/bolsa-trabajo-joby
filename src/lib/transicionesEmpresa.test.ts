import { describe, expect, it } from "vitest";
import { EstatusEmpresa } from "@prisma/client";
import {
    TRANSICIONES_PERMITIDAS,
    empresaEditable,
    esTransicionValida,
} from "./transicionesEmpresa";

describe("transicionesEmpresa", () => {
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

    it("incluye exactamente nueve transiciones acordadas", () => {
        expect(TRANSICIONES_PERMITIDAS).toHaveLength(9);
    });
});
