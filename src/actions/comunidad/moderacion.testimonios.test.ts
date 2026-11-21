import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ usuario: vi.fn(), perfil: vi.fn(), testimonio: vi.fn(), reporte: vi.fn() }));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.usuario }));
vi.mock("./helpers", () => ({ obtenerOCrearPerfilComunidad: mocks.perfil }));
vi.mock("@/lib/prisma", () => ({ prisma: { testimonioEmpresa: { findUnique: mocks.testimonio }, reporte: { findUnique: mocks.reporte } } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { crearReporteAction } from "./moderacion";

const reporteDeTestimonio = {
    tipoDestino: "TESTIMONIO_EMPRESA" as const, targetId: 9, tipo: "OTRO" as const, motivo: "No es cierto", claveDeduplicacion: "rep_testimonio_9_prueba",
};

beforeEach(() => {
    vi.resetAllMocks();
    mocks.usuario.mockResolvedValue({ id: 7 });
    mocks.perfil.mockResolvedValue({ perfil: { id: 3 } });
    mocks.reporte.mockResolvedValue(null);
});
afterEach(() => vi.unstubAllEnvs());

describe("reportar un testimonio con el interruptor apagado (DEC-085)", () => {
    it.each([undefined, "false"])("DEC-085 con INTERRUPTOR_TESTIMONIOS=%j no se reporta ni se lee el testimonio", async (valor) => {
        vi.stubEnv("INTERRUPTOR_TESTIMONIOS", valor);

        expect(await crearReporteAction(reporteDeTestimonio)).toEqual({ error: "Esta función no está disponible." });
        expect(mocks.testimonio).not.toHaveBeenCalled();
    });

    it("DEC-085 con el interruptor encendido el reporte sigue su camino", async () => {
        vi.stubEnv("INTERRUPTOR_TESTIMONIOS", "true");
        mocks.testimonio.mockResolvedValue(null);

        await crearReporteAction(reporteDeTestimonio);
        // Pasó el interruptor: ya busca el testimonio reportado
        expect(mocks.testimonio).toHaveBeenCalledWith({ where: { id: 9 } });
    });
});
