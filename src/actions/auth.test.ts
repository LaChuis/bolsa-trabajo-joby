import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    findUser: vi.fn(), updateUser: vi.fn(), deleteUser: vi.fn(), deleteManyUser: vi.fn(), transaction: vi.fn(),
    compare: vi.fn(), createSession: vi.fn(), sendEmail: vi.fn(), cookieSet: vi.fn(), cookieDelete: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: {
    user: { findUnique: mocks.findUser, update: mocks.updateUser, delete: mocks.deleteUser, deleteMany: mocks.deleteManyUser },
    $transaction: mocks.transaction,
} }));
vi.mock("@/lib/session", () => ({ createSession: mocks.createSession }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare } }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ set: mocks.cookieSet, delete: mocks.cookieDelete })) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: vi.fn(async () => null), esRutaInternaPermitida: vi.fn(() => false) }));

import * as auth from "./auth";

const ahora = new Date("2026-11-03T12:00:00Z");
const ANA = "ana@utchetumal.edu.mx";

function usuario(cambios: Record<string, unknown> = {}) {
    return {
        id: 3, correo: ANA, rol: "ESTUDIANTE", password_hash: "hash", verifiedAt: new Date("2026-10-01"),
        deletedAt: null, scheduledDeletionAt: null, otpCode: null, otpExpiresAt: null,
        ultimo_reenvio_at: null, intentos_reenvio: 0, estudiante: { id: 1 }, empresa: null, ...cambios,
    };
}

function formulario(campos: Record<string, string>) {
    const datos = new FormData();
    for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
    return datos;
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.findUser.mockImplementation(async ({ where }: { where: { correo: string } }) => where.correo === ANA ? usuario() : null);
    mocks.compare.mockResolvedValue(true);
    mocks.updateUser.mockResolvedValue({});
    mocks.sendEmail.mockResolvedValue({ success: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("loginAction (HZ-10)", () => {
    it.each(["Ana@utchetumal.edu.mx", " ANA@UTChetumal.edu.mx "])("RN-CTA-07 %s entra igual que ana@utchetumal.edu.mx", async (correo) => {
        const resultado = await auth.loginAction(formulario({ email: correo, password: "Segura123", tipo: "estudiante" }));
        expect(resultado).toEqual({ success: true, rol: "ESTUDIANTE" });
        expect(mocks.findUser).toHaveBeenCalledWith(expect.objectContaining({ where: { correo: ANA } }));
        expect(mocks.createSession).toHaveBeenCalledWith(3);
    });

    it("sin correo pide llenar los campos", async () => {
        expect(await auth.loginAction(formulario({ password: "x" }))).toEqual({ error: "Por favor, llena todos los campos." });
        expect(mocks.findUser).not.toHaveBeenCalled();
    });
});

describe("registros pendientes (RN-CTA-06)", () => {
    it("RN-CTA-06 ya no existe una acción que borre un registro pendiente con solo su correo", () => {
        expect(Object.keys(auth)).not.toContain("cancelarRegistroPendienteAction");
    });

    it("RN-CTA-06 Modificar correo regresa al formulario sin borrar el registro anterior", async () => {
        mocks.findUser.mockResolvedValue({ rol: "EMPRESA" });
        expect(await auth.prepararModificacionCorreoAction("RH@Acme.com")).toEqual({ success: true, rol: "EMPRESA" });
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: "rh@acme.com" }, select: { rol: true } });
        expect(mocks.cookieDelete).toHaveBeenCalledWith("registro_pendiente");
        expect(mocks.deleteUser).not.toHaveBeenCalled();
        expect(mocks.deleteManyUser).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });
});

describe("búsquedas del código de verificación", () => {
    it("RN-CTA-07 verificarOTPAction busca el correo en minúsculas", async () => {
        mocks.findUser.mockResolvedValue(usuario({ verifiedAt: null, otpCode: "123456", otpExpiresAt: new Date("2026-11-03T12:10:00Z") }));
        expect(await auth.verificarOTPAction(" Ana@UTChetumal.edu.mx", "123456")).toMatchObject({ success: true });
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: ANA } });
    });

    it("RN-CTA-07 reenviarOTPAction busca y escribe al correo en minúsculas", async () => {
        mocks.findUser.mockResolvedValue(usuario({ verifiedAt: null }));
        expect(await auth.reenviarOTPAction("ANA@utchetumal.edu.mx")).toEqual({ success: true });
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: ANA } });
        expect(mocks.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: ANA }));
        expect(mocks.cookieSet).toHaveBeenCalledWith("registro_pendiente", ANA, expect.anything());
    });

    it("RN-CTA-07 establecerCookieRegistroPendienteAction guarda el correo en minúsculas", async () => {
        mocks.findUser.mockResolvedValue(usuario({ verifiedAt: null }));
        expect(await auth.establecerCookieRegistroPendienteAction("Ana@UTChetumal.edu.mx")).toEqual({ success: true });
        expect(mocks.cookieSet).toHaveBeenCalledWith("registro_pendiente", ANA, expect.anything());
    });
});
