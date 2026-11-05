import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    vacante: vi.fn(),
    crearIntencion: vi.fn(),
    leerIntencion: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: { vacante: { findUnique: mocks.vacante } } }));
vi.mock("@/lib/intentPostulacion", () => ({ crearIntencionPostular: mocks.crearIntencion, leerIntencionPostular: mocks.leerIntencion }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { fijarRegresoAVacanteAction, iniciarIntencionPostularAction } from "./intentPostulacion";

const entrada = { vacanteId: 3, redirect: "/v/abc" };

function vacanteCon(fecha_limite: Date | null) {
    return { id: 3, empresaId: 1, estatus: "ABIERTA", fecha_limite, empresa: { estatus_verificacion: "APROBADA" } };
}

describe("iniciarIntencionPostularAction", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe.each([
        ["00:00Z", new Date("2026-11-10T00:00:00.000Z")],
        ["05:00Z", new Date("2026-11-10T05:00:00.000Z")],
    ])("RN-VAC-04 con la fecha límite guardada a las %s", (_variante, fechaLimite) => {
        it.each([
            ["a las 19:00 de Chetumal del día anterior", "2026-11-10T00:00:00.000Z"],
            ["a las 23:59 de Chetumal del día límite", "2026-11-11T04:59:00.000Z"],
        ])("acepta %s", async (_momento, ahora) => {
            vi.setSystemTime(new Date(ahora));
            mocks.vacante.mockResolvedValue(vacanteCon(fechaLimite));
            expect(await iniciarIntencionPostularAction(entrada)).toEqual({ success: true, vacanteId: 3 });
            expect(mocks.crearIntencion).toHaveBeenCalledTimes(1);
        });

        it("rechaza a las 00:00 de Chetumal del día siguiente", async () => {
            vi.setSystemTime(new Date("2026-11-11T05:00:00.000Z"));
            mocks.vacante.mockResolvedValue(vacanteCon(fechaLimite));
            expect(await iniciarIntencionPostularAction(entrada)).toEqual({ error: "La vacante ya cerró." });
            expect(mocks.crearIntencion).not.toHaveBeenCalled();
        });
    });

    it("RN-VAC-04 sin fecha límite acepta", async () => {
        vi.setSystemTime(new Date("2026-11-11T05:00:00.000Z"));
        mocks.vacante.mockResolvedValue(vacanteCon(null));
        expect(await iniciarIntencionPostularAction(entrada)).toEqual({ success: true, vacanteId: 3 });
    });
});

describe("regreso a la vacante al completar el perfil (RN-CTA-16)", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("RN-CTA-16 guarda la vacante con la promesa de regresar al completar el perfil", async () => {
        mocks.vacante.mockResolvedValue(vacanteCon(null));
        await iniciarIntencionPostularAction({ ...entrada, regresarAlCompletar: true });
        expect(mocks.crearIntencion).toHaveBeenCalledWith(expect.objectContaining({ vacanteId: 3, regresarAlCompletar: true }));
    });

    it("RN-CTA-16 marcar o quitar el regreso conserva la vacante guardada", async () => {
        const guardada = { vacanteId: 3, redirect: "/perfil-publico-empresa/a?vacante=b", regresarAlCompletar: false };
        mocks.leerIntencion.mockResolvedValue(guardada);
        expect(await fijarRegresoAVacanteAction(true)).toEqual({ success: true, destino: guardada.redirect });
        expect(mocks.crearIntencion).toHaveBeenCalledWith({ ...guardada, regresarAlCompletar: true });
    });

    it("RN-CTA-16 si ya estaba marcado, no vuelve a firmar la cookie", async () => {
        mocks.leerIntencion.mockResolvedValue({ vacanteId: 3, redirect: "/v/abc", regresarAlCompletar: true });
        await fijarRegresoAVacanteAction(true);
        expect(mocks.crearIntencion).not.toHaveBeenCalled();
    });

    it("RN-CTA-16 sin vacante guardada no hace nada", async () => {
        mocks.leerIntencion.mockResolvedValue(null);
        expect(await fijarRegresoAVacanteAction(false)).toEqual({ success: false });
        expect(mocks.crearIntencion).not.toHaveBeenCalled();
    });
});
