import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    findUser: vi.fn(), compare: vi.fn(), sendEmail: vi.fn(),
    consultar: vi.fn(), registrar: vi.fn(), limpiar: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUser } } }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare } }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("./limiteIntentos", async (original) => ({
    ...(await original<typeof import("./limiteIntentos")>()),
    consultarBloqueoLogin: mocks.consultar,
    registrarFalloLogin: mocks.registrar,
    limpiarFallosConexion: mocks.limpiar,
}));

import { CREDENCIALES_INCORRECTAS, comprobarCredenciales } from "./credenciales";

const ANA = "ana@utchetumal.edu.mx";
const IP = "203.0.113.7";
const ana = { id: 3, correo: ANA, rol: "ESTUDIANTE", password_hash: "hash-de-ana" };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.consultar.mockResolvedValue(null);
    mocks.registrar.mockResolvedValue({ cuentaRecienBloqueada: false });
    mocks.findUser.mockImplementation(async ({ where }: { where: { correo: string } }) => where.correo === ANA ? ana : null);
    mocks.compare.mockImplementation(async (password: string, hash: string) => hash === "hash-de-ana" && password === "Correcta1");
    mocks.sendEmail.mockResolvedValue({ success: true });
    vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("comprobarCredenciales (RN-CTA-18, DEC-075)", () => {
    it("RN-CTA-18 con la contraseña correcta entra y borra el contador de su conexión", async () => {
        expect(await comprobarCredenciales(ANA, "Correcta1", IP)).toEqual({ ok: true, usuario: ana });
        expect(mocks.limpiar).toHaveBeenCalledWith(ANA, IP);
        expect(mocks.registrar).not.toHaveBeenCalled();
    });

    it("RN-CTA-18 DEC-075 un correo inexistente y una contraseña incorrecta dan el mismo mensaje y cuentan igual", async () => {
        const inexistente = await comprobarCredenciales("nadie@utchetumal.edu.mx", "Correcta1", IP);
        const incorrecta = await comprobarCredenciales(ANA, "Otra", IP);
        expect(inexistente).toEqual({ ok: false, motivo: "credenciales", error: CREDENCIALES_INCORRECTAS });
        expect(incorrecta).toEqual(inexistente);
        expect(mocks.registrar).toHaveBeenCalledWith("nadie@utchetumal.edu.mx", IP, expect.any(Date));
        expect(mocks.registrar).toHaveBeenCalledWith(ANA, IP, expect.any(Date));
    });

    it("HZ-11 con un correo inexistente también compara una contraseña, así tarda lo mismo", async () => {
        await comprobarCredenciales("nadie@utchetumal.edu.mx", "x", IP);
        expect(mocks.compare).toHaveBeenCalledWith("x", expect.stringMatching(/^\$2[aby]\$10\$/));
    });

    it("RN-CTA-18 mientras hay un bloqueo, ni la contraseña correcta entra", async () => {
        mocks.consultar.mockResolvedValue({ nivel: "conexion", hasta: new Date(Date.now() + 10 * 60_000) });
        const resultado = await comprobarCredenciales(ANA, "Correcta1", IP);
        expect(resultado).toMatchObject({ ok: false, motivo: "bloqueo", error: expect.stringContaining("Demasiados intentos fallidos") });
        expect(mocks.compare).not.toHaveBeenCalled();
        expect(mocks.registrar).not.toHaveBeenCalled();
    });

    it("RN-CTA-18 el fallo que bloquea la cuenta avisa al dueño por correo", async () => {
        mocks.registrar.mockResolvedValue({ cuentaRecienBloqueada: true });
        await comprobarCredenciales(ANA, "Otra", IP);
        expect(mocks.sendEmail).toHaveBeenCalledOnce();
        expect(mocks.sendEmail.mock.calls[0][0]).toMatchObject({
            to: ANA, type: "WARNING", buttonUrl: expect.stringMatching(/\/recuperar-contrasena$/),
            message: expect.stringContaining("Si no fuiste tú, cambia tu contraseña"),
        });
    });

    it("RN-CTA-18 si el correo bloqueado no existe, no se envía nada", async () => {
        mocks.registrar.mockResolvedValue({ cuentaRecienBloqueada: true });
        await comprobarCredenciales("nadie@utchetumal.edu.mx", "x", IP);
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("si el aviso no se puede enviar, el login responde igual", async () => {
        mocks.registrar.mockResolvedValue({ cuentaRecienBloqueada: true });
        mocks.sendEmail.mockRejectedValue(new Error("Resend caído"));
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(await comprobarCredenciales(ANA, "Otra", IP)).toMatchObject({ ok: false, error: CREDENCIALES_INCORRECTAS });
    });
});
