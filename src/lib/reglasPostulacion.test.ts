import { describe, expect, it } from "vitest";
import { EstatusPostulacion } from "@prisma/client";
import { esCandidaturaVisibleParaEmpresa, postulacionesVisibles, validarMensajePostulacion } from "./reglasPostulacion";

const HOY = new Date("2026-09-25T12:00:00.000Z");

describe("postulacionesVisibles", () => {
    it("muestra postulaciones activas o en revision", () => {
        expect(
            postulacionesVisibles({
                estatus: EstatusPostulacion.ENVIADA,
                canceladaAt: null,
                resueltaAt: null,
                createdAt: HOY,
            }, HOY),
        ).toBe(true);
        expect(
            postulacionesVisibles({
                estatus: EstatusPostulacion.ACEPTADA,
                canceladaAt: null,
                resueltaAt: HOY,
                createdAt: HOY,
            }, HOY),
        ).toBe(true);
    });

    it("oculta canceladas o rechazadas después de 30 días", () => {
        const hace31Dias = new Date(HOY.getTime() - 31 * 24 * 60 * 60 * 1000);
        expect(
            postulacionesVisibles({
                estatus: EstatusPostulacion.CANCELADA,
                canceladaAt: hace31Dias,
                resueltaAt: null,
                createdAt: hace31Dias,
            }, HOY),
        ).toBe(false);
        expect(
            postulacionesVisibles({
                estatus: EstatusPostulacion.RECHAZADA,
                canceladaAt: null,
                resueltaAt: hace31Dias,
                createdAt: hace31Dias,
            }, HOY),
        ).toBe(false);
    });

    it("muestra canceladas o rechazadas dentro de los 30 días", () => {
        const hace10Dias = new Date(HOY.getTime() - 10 * 24 * 60 * 60 * 1000);
        expect(
            postulacionesVisibles({
                estatus: EstatusPostulacion.CANCELADA,
                canceladaAt: hace10Dias,
                resueltaAt: null,
                createdAt: hace10Dias,
            }, HOY),
        ).toBe(true);
    });
});

describe("esCandidaturaVisibleParaEmpresa", () => {
    const graciaVencida = new Date(HOY.getTime() - 60 * 1000);
    const enGracia = new Date(HOY.getTime() + 60 * 1000);

    it("oculta canceladas aunque haya vencido la gracia", () => {
        expect(esCandidaturaVisibleParaEmpresa({ estatus: EstatusPostulacion.CANCELADA, editableHasta: graciaVencida }, HOY)).toBe(false);
    });

    it("oculta candidaturas dentro del periodo de gracia", () => {
        expect(esCandidaturaVisibleParaEmpresa({ estatus: EstatusPostulacion.ENVIADA, editableHasta: enGracia }, HOY)).toBe(false);
    });

    it.each([
        EstatusPostulacion.ENVIADA,
        EstatusPostulacion.VISTA,
        EstatusPostulacion.EN_REVISION,
        EstatusPostulacion.ACEPTADA,
        EstatusPostulacion.RECHAZADA,
    ])("muestra %s con gracia vencida", (estatus) => {
        expect(esCandidaturaVisibleParaEmpresa({ estatus, editableHasta: graciaVencida }, HOY)).toBe(true);
    });
});

describe("validarMensajePostulacion", () => {
    it("rechaza vacíos y no strings", () => {
        expect(validarMensajePostulacion("").ok).toBe(false);
        expect(validarMensajePostulacion("   ").ok).toBe(false);
        expect(validarMensajePostulacion(undefined).ok).toBe(false);
        expect(validarMensajePostulacion(123).ok).toBe(false);
    });

    it("acepta mensajes dentro del límite", () => {
        const resultado = validarMensajePostulacion("  hola  ");
        expect(resultado.ok).toBe(true);
        if (resultado.ok) expect(resultado.limpio).toBe("hola");
    });

    it("rechaza mensajes demasiado largos", () => {
        const mensaje = "a".repeat(1001);
        const resultado = validarMensajePostulacion(mensaje);
        expect(resultado.ok).toBe(false);
    });
});
