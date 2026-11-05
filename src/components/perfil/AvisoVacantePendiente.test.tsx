import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ vacante: vi.fn(), estudiante: vi.fn(), leer: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { vacante: { findUnique: mocks.vacante }, estudiante: { findUnique: mocks.estudiante } } }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: mocks.leer }));
vi.mock("./AvisoVacantePendienteCliente", () => ({ default: () => null }));

import AvisoVacantePendiente from "./AvisoVacantePendiente";

const VACANTE = "/perfil-publico-empresa/abc?vacante=xyz";
const abierta = {
    titulo: "Prácticas", estatus: "ABIERTA", fecha_limite: null,
    empresa: { nombre_comercial: "Soluciones del Caribe", estatus_verificacion: "APROBADA", usuario: { estadoCuenta: "ACTIVA" } },
};
const vacio = {
    estado: null, municipio: null, bio: null, habilidades: [], foto_perfil_url: null, cv_url: null,
    perfil_completado_at: null, experiencias: [], proyectos: [],
};

describe("AvisoVacantePendiente (RN-CTA-16)", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.leer.mockResolvedValue({ vacanteId: 7, redirect: VACANTE, regresarAlCompletar: true });
        mocks.estudiante.mockResolvedValue(vacio);
    });

    it("RN-CTA-16 pasa la vacante guardada, si el perfil está listo y si Joby prometió regresarlo", async () => {
        mocks.vacante.mockResolvedValue(abierta);
        const elemento = await AvisoVacantePendiente({ usuarioId: 3 });
        expect(elemento?.props).toEqual({
            titulo: "Prácticas", empresa: "Soluciones del Caribe", destino: VACANTE, listo: false, regresoPendiente: true,
        });
    });

    it.each([
        ["cerrada", { ...abierta, estatus: "CERRADA" }],
        ["de una empresa desactivada", { ...abierta, empresa: { ...abierta.empresa, usuario: { estadoCuenta: "DESACTIVADA" } } }],
        ["que ya no existe", null],
    ])("RN-CTA-16 con una vacante %s no muestra el aviso", async (_caso, vacante) => {
        mocks.vacante.mockResolvedValue(vacante);
        expect(await AvisoVacantePendiente({ usuarioId: 3 })).toBeNull();
    });

    it("sin vacante guardada no consulta nada", async () => {
        mocks.leer.mockResolvedValue(null);
        expect(await AvisoVacantePendiente({ usuarioId: 3 })).toBeNull();
        expect(mocks.vacante).not.toHaveBeenCalled();
    });
});
