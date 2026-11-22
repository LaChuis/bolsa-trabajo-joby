import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sesion: vi.fn(), admin: vi.fn(), actualizar: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.sesion }));
vi.mock("@/lib/prisma", () => ({ prisma: { admin: { findUnique: mocks.admin, update: mocks.actualizar } } }));

import { completarPerfilAdmin } from "./adminConfig";

function datos(nombre = "rosa", apellidoPaterno = "díaz") {
    const formulario = new FormData();
    formulario.set("nombre", nombre);
    formulario.set("apellidoPaterno", apellidoPaterno);
    return formulario;
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.sesion.mockResolvedValue({ userId: 5 });
    mocks.actualizar.mockResolvedValue({});
});

describe("completarPerfilAdmin (RN-ADM-02, PM 2026-11-22)", () => {
    it("RN-ADM-02 el superadmin edita sus datos en «Personal y Config»", async () => {
        mocks.admin.mockResolvedValue({ id: 1, nombre: "Ana", esSuperAdmin: true });
        expect(await completarPerfilAdmin(datos())).toEqual({ success: true });
        expect(mocks.actualizar.mock.calls[0][0].data).toMatchObject({ nombre: "Rosa", apellidoPaterno: "Díaz" });
    });

    it("RN-ADM-02 un admin normal completa su perfil la primera vez", async () => {
        mocks.admin.mockResolvedValue({ id: 2, nombre: "", esSuperAdmin: false });
        expect(await completarPerfilAdmin(datos())).toEqual({ success: true });
    });

    it("RN-ADM-02 después, sus datos solo los cambia el superadmin", async () => {
        mocks.admin.mockResolvedValue({ id: 2, nombre: "Luis", esSuperAdmin: false });
        expect(await completarPerfilAdmin(datos())).toEqual({ error: "Tus datos solo los puede cambiar el superadmin." });
        expect(mocks.actualizar).not.toHaveBeenCalled();
    });
});
