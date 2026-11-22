import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ empresas: vi.fn(), vacantes: vi.fn(), admin: vi.fn(), exigir: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
    prisma: { empresa: { count: mocks.empresas }, vacante: { count: mocks.vacantes }, admin: { findUnique: mocks.admin } },
}));
vi.mock("@/lib/auth/exigirPermisoAdmin", () => ({ exigirPermisoAdmin: mocks.exigir }));

import { filtroVacanteVisibleParaEstudiantes } from "@/lib/vacanteEstatus";
import AdminDashboardPage from "./page";

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-17T18:00:00Z"));
    mocks.empresas.mockResolvedValue(0);
    mocks.vacantes.mockResolvedValue(7);
    mocks.exigir.mockResolvedValue(70);
    mocks.admin.mockResolvedValue({ esSuperAdmin: false });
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

    it("RN-ADM-02 «Configurar sistema» solo aparece para el superadmin (DEC-048)", async () => {
        expect(renderToStaticMarkup(await AdminDashboardPage())).not.toContain("Configurar sistema");
        expect(mocks.exigir).toHaveBeenCalledWith("admin.dashboard");

        mocks.admin.mockResolvedValue({ esSuperAdmin: true });
        const html = renderToStaticMarkup(await AdminDashboardPage());
        expect(html).toContain("Configurar sistema");
        expect(html).toContain('href="/admin/configuracion"');
        vi.useRealTimers();
    });

    it("HZ-18 hay tarjeta para las empresas que no envían su solicitud y lleva a su pestaña", async () => {
        mocks.empresas.mockImplementation(async ({ where }: { where: { estatus_verificacion: string } }) =>
            (where.estatus_verificacion === "SIN_ENVIAR" ? 4 : 0));
        const html = renderToStaticMarkup(await AdminDashboardPage());
        expect(mocks.empresas).toHaveBeenCalledWith({ where: { estatus_verificacion: "SIN_ENVIAR" } });
        expect(html).toContain("Sin Enviar");
        expect(html).toContain('href="/admin/empresas?tab=SIN_ENVIAR"');
        vi.useRealTimers();
    });
});
