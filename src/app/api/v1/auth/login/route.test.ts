import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findUser: vi.fn(), compare: vi.fn(), firmar: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUser, update: vi.fn() } } }));
vi.mock("@/lib/session", () => ({ signSessionToken: mocks.firmar }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare } }));

import { POST } from "./route";

const ANA = "ana@utchetumal.edu.mx";

function peticion(cuerpo: unknown) {
    return new Request("http://localhost/api/v1/auth/login", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo),
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.findUser.mockImplementation(async ({ where }: { where: { correo: string } }) => where.correo === ANA ? {
        id: 3, correo: ANA, rol: "ESTUDIANTE", password_hash: "hash", verifiedAt: new Date("2026-10-01"),
        deletedAt: null, scheduledDeletionAt: null, otpExpiresAt: null,
        estudiante: { nombre: "Ana", apellidoPaterno: "Pérez" }, empresa: null,
    } : null);
    mocks.compare.mockResolvedValue(true);
    mocks.firmar.mockResolvedValue("token-de-prueba");
});

describe("POST /api/v1/auth/login (HZ-10)", () => {
    it.each(["Ana@utchetumal.edu.mx", " ANA@UTCHETUMAL.EDU.MX "])("RN-CTA-07 la app entra con %s igual que con el correo en minúsculas", async (correo) => {
        const respuesta = await POST(peticion({ email: correo, password: "Segura123", tipo: "estudiante" }));
        expect(respuesta.status).toBe(200);
        expect(await respuesta.json()).toMatchObject({ success: true, token: "token-de-prueba", usuario: { correo: ANA } });
        expect(mocks.findUser).toHaveBeenCalledWith(expect.objectContaining({ where: { correo: ANA } }));
    });

    it("rechaza un correo sin @", async () => {
        const respuesta = await POST(peticion({ email: "ana", password: "x" }));
        expect(respuesta.status).toBe(400);
        expect(mocks.findUser).not.toHaveBeenCalled();
    });
});
