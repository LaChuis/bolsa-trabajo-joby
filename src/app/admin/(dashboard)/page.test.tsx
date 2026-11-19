import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ empresas: vi.fn(), vacantes: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
    prisma: { empresa: { count: mocks.empresas }, vacante: { count: mocks.vacantes } },
}));

import { filtroVacanteVisibleParaEstudiantes } from "@/lib/vacanteEstatus";
import AdminDashboardPage from "./page";

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-17T18:00:00Z"));
    mocks.empresas.mockResolvedValue(0);
    mocks.vacantes.mockResolvedValue(7);
});

describe("AdminDashboardPage (RN-ADM-06)", () => {
    it("RN-ADM-06 «Vacantes Activas» cuenta lo mismo que el catálogo y lleva a la lista con ese filtro (DEC-046)", async () => {
        const html = renderToStaticMarkup(await AdminDashboardPage());
        expect(mocks.vacantes).toHaveBeenCalledWith({ where: filtroVacanteVisibleParaEstudiantes(new Date()) });
        expect(html).toContain('href="/admin/vacantes?estado=CATALOGO"');
        expect(html).not.toContain('href="#"');
        vi.useRealTimers();
    });

    it("HZ-54 «Cuentas Suspendidas» ya no dice «Penalizadas sin acceso»: entran, pero no ven candidatos", async () => {
        const html = renderToStaticMarkup(await AdminDashboardPage());
        expect(html).not.toContain("Penalizadas sin acceso");
        expect(html).toContain("Sin candidatos y con vacantes pausadas");
        vi.useRealTimers();
    });
});
