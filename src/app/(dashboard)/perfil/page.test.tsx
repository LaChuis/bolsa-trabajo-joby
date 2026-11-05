import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), usuario: vi.fn(), empresas: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.usuario }, empresa: { findMany: mocks.empresas } } }));
vi.mock("next/navigation", () => ({ redirect: (ruta: string): never => { throw new Error(`REDIRECT:${ruta}`); } }));
vi.mock("@/actions/experiencias/gestion", () => ({ obtenerMisExperienciasAction: vi.fn().mockResolvedValue([]) }));
vi.mock("@/actions/experiencias/acreditaciones", () => ({ obtenerEstadiasYPostulacionesAceptadasAction: vi.fn().mockResolvedValue([]) }));
vi.mock("@/app/perfil/components/ListaProyectos", () => ({ default: () => null }));
vi.mock("@/app/perfil/components/ListaEducacion", () => ({ default: () => null }));
vi.mock("@/app/perfil/components/AvatarEditor", () => ({ default: () => null }));
vi.mock("@/app/perfil/components/GestionCV", () => ({ default: () => null }));
vi.mock("@/app/perfil/components/CompartirPerfil", () => ({ default: () => null }));
vi.mock("@/components/perfil/SeccionExperiencias", () => ({ SeccionExperiencias: () => null }));

import PerfilPage from "./page";

beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockResolvedValue({ userId: 9 });
    mocks.usuario.mockResolvedValue(null);
    mocks.empresas.mockResolvedValue([]);
});

describe("PerfilPage (RN-GEN-05)", () => {
    it("RN-GEN-05 solo ofrece elegir empresas con la cuenta activa y aprobadas", async () => {
        await PerfilPage();
        expect(mocks.empresas).toHaveBeenCalledWith({
            where: { usuario: { estadoCuenta: "ACTIVA" }, estatus_verificacion: "APROBADA" },
            select: { id: true, nombre_comercial: true, logo_url: true },
            orderBy: { nombre_comercial: "asc" },
        });
    });
});
