import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPRESA_VISIBLE } from "@/lib/cuentas/visibilidad";

const mocks = vi.hoisted(() => ({
    getUsuarioAutenticado: vi.fn(),
    findEstudiante: vi.fn(),
    findVacantes: vi.fn(),
}));

vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.getUsuarioAutenticado }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        estudiante: { findUnique: mocks.findEstudiante },
        vacante: { findMany: mocks.findVacantes },
    },
}));

import { obtenerRecomendacionesExplicablesAction } from "./recomendaciones";

describe("obtenerRecomendacionesExplicablesAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getUsuarioAutenticado.mockResolvedValue({ id: 1, estudiante: { id: 2 } });
        mocks.findEstudiante.mockResolvedValue({
            id: 2,
            habilidades: [],
            tipos_contrato: [],
            carrera: null,
            experienciasAcreditadas: [],
        });
        mocks.findVacantes.mockResolvedValue([]);
    });

    it("RN-GEN-05: solo recomienda vacantes abiertas de empresas aprobadas con la cuenta activa", async () => {
        const resultado = await obtenerRecomendacionesExplicablesAction();

        expect(resultado.success).toBe(true);
        const { where } = mocks.findVacantes.mock.calls[0][0];
        expect(where).toMatchObject({ estatus: "ABIERTA", empresa: EMPRESA_VISIBLE });
    });
});
