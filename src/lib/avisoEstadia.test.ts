import { describe, expect, it } from "vitest";
import { TipoContrato } from "@prisma/client";
import { esVacanteEstadiaProfesional, MENSAJE_AVISO_ESTADIA } from "./avisoEstadia";

describe("esVacanteEstadiaProfesional", () => {
    it("considera estadía solo cuando tipo_contrato es ESTADIA", () => {
        expect(esVacanteEstadiaProfesional({ tipo_contrato: TipoContrato.ESTADIA })).toBe(true);
        expect(esVacanteEstadiaProfesional({ tipo_contrato: TipoContrato.MEDIO_TIEMPO })).toBe(false);
        expect(esVacanteEstadiaProfesional({ tipo_contrato: TipoContrato.TIEMPO_COMPLETO })).toBe(false);
    });

    it("expone un mensaje de aviso institucional", () => {
        expect(MENSAJE_AVISO_ESTADIA).toMatch(/Vinculación Académica/);
        expect(MENSAJE_AVISO_ESTADIA).toMatch(/biblioteca/);
    });
});
