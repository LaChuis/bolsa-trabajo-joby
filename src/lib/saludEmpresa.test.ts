import { describe, expect, it } from "vitest";
import { EstatusEmpresa } from "@prisma/client";
import { calcularSaludEmpresa, type EmpresaParaSalud } from "./saludEmpresa";

const baseAprobada: EmpresaParaSalud = {
    estatus_verificacion: EstatusEmpresa.APROBADA,
    descripcion: "Descripción válida de la empresa",
    logo_url: "data:image/png;base64,logo",
    fotos_empresa: ["data:image/png;base64,foto"],
};

describe("calcularSaludEmpresa", () => {
    it("no aplica a empresas no aprobadas", () => {
        const resultado = calcularSaludEmpresa({
            ...baseAprobada,
            estatus_verificacion: EstatusEmpresa.PENDIENTE,
        });

        expect(resultado.aplica).toBe(false);
        expect(resultado.nivel).toBeNull();
        expect(resultado.faltantes).toEqual([]);
        expect(resultado.completos).toBe(0);
    });

    it("marca OPTIMA cuando los 3 campos están presentes", () => {
        const resultado = calcularSaludEmpresa(baseAprobada);

        expect(resultado.aplica).toBe(true);
        expect(resultado.nivel).toBe("OPTIMA");
        expect(resultado.completos).toBe(3);
        expect(resultado.faltantes).toEqual([]);
    });

    it("marca DEFICIENTE cuando falta 1 campo (logo)", () => {
        const resultado = calcularSaludEmpresa({ ...baseAprobada, logo_url: null });

        expect(resultado.nivel).toBe("DEFICIENTE");
        expect(resultado.completos).toBe(2);
        expect(resultado.faltantes).toEqual(["Logo de la empresa"]);
    });

    it("marca DEFICIENTE cuando falta 1 campo (descripción vacía)", () => {
        const resultado = calcularSaludEmpresa({ ...baseAprobada, descripcion: null });

        expect(resultado.nivel).toBe("DEFICIENTE");
        expect(resultado.completos).toBe(2);
        expect(resultado.faltantes).toEqual(["Descripción de la empresa"]);
    });

    it("marca CRITICA cuando faltan 2 campos", () => {
        const resultado = calcularSaludEmpresa({
            ...baseAprobada,
            descripcion: null,
            fotos_empresa: [],
        });

        expect(resultado.nivel).toBe("CRITICA");
        expect(resultado.completos).toBe(1);
        expect(resultado.faltantes).toEqual([
            "Descripción de la empresa",
            "Fotos de instalaciones",
        ]);
    });

    it("marca CRITICA cuando faltan los 3 campos", () => {
        const resultado = calcularSaludEmpresa({
            estatus_verificacion: EstatusEmpresa.APROBADA,
            descripcion: null,
            logo_url: null,
            fotos_empresa: [],
        });

        expect(resultado.nivel).toBe("CRITICA");
        expect(resultado.completos).toBe(0);
        expect(resultado.faltantes).toHaveLength(3);
        expect(resultado.faltantes).toContain("Descripción de la empresa");
        expect(resultado.faltantes).toContain("Logo de la empresa");
        expect(resultado.faltantes).toContain("Fotos de instalaciones");
    });

    it("no aplica en SUSPENDIDA ni RECHAZADA", () => {
        const suspendido = calcularSaludEmpresa({ ...baseAprobada, estatus_verificacion: EstatusEmpresa.SUSPENDIDA });
        const rechazado = calcularSaludEmpresa({ ...baseAprobada, estatus_verificacion: EstatusEmpresa.RECHAZADA });

        expect(suspendido.aplica).toBe(false);
        expect(rechazado.aplica).toBe(false);
    });
});
