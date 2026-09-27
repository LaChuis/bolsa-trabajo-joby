import { describe, expect, it } from "vitest";
import { EstatusEmpresa } from "@prisma/client";
import { calcularProgresoEmpresa, type EmpresaParaProgreso } from "./perfilEmpresa";

const empresaCompleta: EmpresaParaProgreso = {
    razon_social: "Empresa de Prueba S.A. de C.V.",
    rfc: "EPT010101AAA",
    estado: "Quintana Roo",
    municipio: "Othón P. Blanco",
    contactoAutorizado: true,
    descripcion: "Descripción de la empresa.",
    logo_url: "data:image/png;base64,logo",
    fotos_empresa: ["data:image/png;base64,foto"],
};

describe("calcularProgresoEmpresa", () => {
    it("no permite completar el progreso sin una constancia fiscal", () => {
        const resultado = calcularProgresoEmpresa({
            ...empresaCompleta,
            estatus_verificacion: EstatusEmpresa.SIN_ENVIAR,
        });

        expect(resultado.progreso).toBe(90);
        expect(resultado.faltantes).toContain("Constancia fiscal en PDF (+10%)");
    });

    it("considera completo el expediente cuando ya se adjuntó la constancia", () => {
        const resultado = calcularProgresoEmpresa({
            ...empresaCompleta,
            constanciaFiscalLista: true,
            estatus_verificacion: EstatusEmpresa.SIN_ENVIAR,
        });

        expect(resultado.progreso).toBe(100);
        expect(resultado.faltantes).toEqual([]);
    });

    it("no completa el expediente si falta la declaración de autorización del contacto", () => {
        const resultado = calcularProgresoEmpresa({
            ...empresaCompleta,
            contactoAutorizado: false,
            constanciaFiscalLista: true,
            estatus_verificacion: EstatusEmpresa.SIN_ENVIAR,
        });

        expect(resultado.progreso).toBe(90);
        expect(resultado.faltantes).toContain("Autorización para gestionar vacantes (+10%)");
    });

    it("mantiene completos los perfiles aprobados previos a este requisito", () => {
        const resultado = calcularProgresoEmpresa({
            ...empresaCompleta,
            estatus_verificacion: EstatusEmpresa.APROBADA,
        });

        expect(resultado.progreso).toBe(100);
        expect(resultado.faltantesAlerta).toEqual([]);
    });
});
