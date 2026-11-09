import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPRESA_VISIBLE } from "@/lib/cuentas/visibilidad";

const mocks = vi.hoisted(() => ({ findVacantes: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { vacante: { findMany: mocks.findVacantes } } }));
vi.mock("@/components/VacantesCarousel", () => ({ default: () => null }));

import TVDisplayPage, { metadata } from "./page";

describe("/tv (cartelera)", () => {
    it("RN-VAC-03 la cartelera tampoco se indexa (PM, 2026-11-09)", () => {
        expect(metadata.robots).toEqual({ index: false });
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.findVacantes.mockResolvedValue([]);
    });

    it("RN-GEN-05: solo muestra vacantes de empresas aprobadas con la cuenta activa", async () => {
        await TVDisplayPage();

        const { where } = mocks.findVacantes.mock.calls[0][0];
        expect(where).toMatchObject({ estatus: "ABIERTA", empresa: EMPRESA_VISIBLE });
    });
});
