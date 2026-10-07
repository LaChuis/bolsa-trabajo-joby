import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusEmpresa, EstatusVacante, RolUsuario } from "@prisma/client";

const mocks = vi.hoisted(() => ({
    usuario: vi.fn(),
    vacantes: vi.fn(),
    conteo: vi.fn(),
    after: vi.fn(),
    cliente: vi.fn(),
}));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.usuario }));
vi.mock("@/lib/prisma", () => ({
    prisma: { vacante: { findMany: mocks.vacantes, count: mocks.conteo } },
}));
vi.mock("next/navigation", () => ({
    redirect: (ruta: string): never => {
        throw new Error(`REDIRECT:${ruta}`);
    },
}));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/components/empresa/VacantesClient", () => ({ default: mocks.cliente }));

import VacantesPage from "./page";

const cuenta = {
    id: 7, rol: RolUsuario.EMPRESA,
    empresa: { id: 4, usuarioId: 7, estatus_verificacion: EstatusEmpresa.APROBADA },
};

beforeEach(() => {
    vi.resetAllMocks();
    mocks.usuario.mockResolvedValue(cuenta);
    mocks.vacantes.mockResolvedValue([]);
    mocks.conteo.mockResolvedValue(0);
    mocks.cliente.mockReturnValue(null);
});

async function htmlPagina(tab?: string) {
    return renderToStaticMarkup(
        await VacantesPage({ searchParams: Promise.resolve(tab ? { tab } : {}) }),
    );
}

describe("VacantesPage", () => {
    it("redirige sin empresa autenticada antes de leer", async () => {
        mocks.usuario.mockResolvedValue(null);
        await expect(htmlPagina()).rejects.toThrow("REDIRECT:/login?tipo=empresa");
        expect(mocks.vacantes).not.toHaveBeenCalled();
    });

    it("filtra activas por defecto con select minimo", async () => {
        await htmlPagina();
        expect(mocks.vacantes).toHaveBeenCalledWith({
            where: { empresaId: 4, estatus: { in: [EstatusVacante.ABIERTA, EstatusVacante.PAUSADA] } },
            select: expect.objectContaining({ id: true, _count: expect.anything() }),
            orderBy: { createdAt: "desc" },
        });
        expect(mocks.cliente.mock.calls[0][0]).toMatchObject({
            totalVacantes: 0, estatusEmpresa: EstatusEmpresa.APROBADA, filtroTab: "activas",
        });
    });

    it.each(["vencidas", "cerradas"] as const)("filtra %s por searchParams", async (tab) => {
        await htmlPagina(tab);
        const esperado = tab === "vencidas" ? EstatusVacante.VENCIDA : EstatusVacante.CERRADA;
        expect(mocks.vacantes).toHaveBeenCalledWith({
            where: { empresaId: 4, estatus: esperado },
            select: expect.anything(),
            orderBy: { createdAt: "desc" },
        });
        expect(mocks.cliente.mock.calls[0][0].filtroTab).toBe(tab);
    });

    it("ignora un tab invalido y programa la sincronizacion fuera del render", async () => {
        await htmlPagina("inexistente");
        expect(mocks.cliente.mock.calls[0][0].filtroTab).toBe("activas");
        expect(mocks.after).toHaveBeenCalledTimes(1);
    });
});
