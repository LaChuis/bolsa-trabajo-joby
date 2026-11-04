import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    vacante: vi.fn(),
    crearIntencion: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: { vacante: { findUnique: mocks.vacante } } }));
vi.mock("@/lib/intentPostulacion", () => ({ crearIntencionPostular: mocks.crearIntencion }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { iniciarIntencionPostularAction } from "./intentPostulacion";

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
