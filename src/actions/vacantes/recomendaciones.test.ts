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
import { urlPerfilPublicoVacante } from "@/lib/vacanteUrls";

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

    it("HZ-127 «Ver Convocatoria» lleva al detalle de la vacante, no a /inicio", async () => {
        mocks.findVacantes.mockResolvedValue([{
            id: 41, empresaId: 7, titulo: "Barista", descripcion: "Bebidas de espresso", modalidad: "PRESENCIAL", tipo_contrato: "MEDIO_TIEMPO",
            estado: "Quintana Roo", municipio: "Bacalar", sueldo_min: null, sueldo_max: null, habilidades_req: [],
            empresa: { nombre_comercial: "Café", logo_url: null },
        }]);
        const resultado = await obtenerRecomendacionesExplicablesAction();
        expect(resultado.recomendaciones?.[0]?.enlace).toBe(urlPerfilPublicoVacante(7, 41));
    });
});
