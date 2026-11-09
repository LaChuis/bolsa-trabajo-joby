import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPRESA_VISIBLE } from "@/lib/cuentas/visibilidad";

const mocks = vi.hoisted(() => ({
    contarVacantes: vi.fn(),
    findVacantes: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: { vacante: { count: mocks.contarVacantes, findMany: mocks.findVacantes } },
}));

import VacantesPublicasPage, { metadata } from "./page";

describe("/vacantes (lista pública)", () => {
    it("RN-VAC-03 el catálogo pide a los buscadores no indexarlo (noindex)", () => {
        expect(metadata.robots).toEqual({ index: false });
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.contarVacantes.mockResolvedValue(0);
        mocks.findVacantes.mockResolvedValue([]);
    });

    it("RN-GEN-05: solo lista vacantes de empresas aprobadas con la cuenta activa, también al buscar", async () => {
        await VacantesPublicasPage({ searchParams: Promise.resolve({ q: "dev" }) });

        const { where } = mocks.findVacantes.mock.calls[0][0];
        expect(where.AND[0]).toMatchObject({ estatus: "ABIERTA", empresa: EMPRESA_VISIBLE });
        expect(where.AND).toHaveLength(2); // la búsqueda va aparte y no pisa la visibilidad
        expect(mocks.contarVacantes).toHaveBeenCalledWith({ where });
    });
});
