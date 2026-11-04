import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatosRegistroEmpresa } from "@/lib/registro/esquemas";
import { AVISO_RFC_PENDIENTE } from "@/lib/registro/registroPendiente";

const mocks = vi.hoisted(() => {
    const tx = {
        $queryRaw: vi.fn(),
        user: { findUnique: vi.fn(), deleteMany: vi.fn() },
        outboxEvento: { updateMany: vi.fn() },
    };
    return {
        tx,
        findUser: vi.fn(), updateUser: vi.fn(), createUser: vi.fn(), findEmpresa: vi.fn(),
        transaction: vi.fn(),
        sendEmail: vi.fn(), resendSend: vi.fn(), cookieSet: vi.fn(), cookieDelete: vi.fn(),
        hash: vi.fn(), createSession: vi.fn(),
    };
});

vi.mock("@/lib/prisma", () => ({ prisma: {
    user: { findUnique: mocks.findUser, update: mocks.updateUser, create: mocks.createUser },
    empresa: { findUnique: mocks.findEmpresa },
    $transaction: mocks.transaction,
} }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/session", () => ({ createSession: mocks.createSession }));
vi.mock("bcryptjs", () => ({ default: { genSalt: vi.fn(async () => "sal"), hash: mocks.hash, compare: vi.fn() } }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ set: mocks.cookieSet, delete: mocks.cookieDelete })) }));
vi.mock("resend", () => ({ Resend: class { emails = { send: mocks.resendSend }; } }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: vi.fn(async () => null), esRutaInternaPermitida: vi.fn(() => false) }));

import { registrarEmpresa } from "./registroEmpresa";
import { verificarOTPAction } from "./auth";

const ahora = new Date("2026-11-03T12:00:00Z");
const vigente = new Date("2026-11-03T12:10:00Z");
const vencido = new Date("2026-11-03T11:50:00Z");
const OTRA = "otra@empresa.com";

function pendiente(cambios: Record<string, unknown> = {}) {
    return {
        id: 9, correo: OTRA, rol: "EMPRESA", verifiedAt: null, password_hash: "hash-de-la-otra",
        otpCode: "111111", otpExpiresAt: vigente, ultimo_reenvio_at: new Date("2026-11-03T11:30:00Z"), intentos_reenvio: 0,
        ...cambios,
    };
}

function datosEmpresa(cambios: Record<string, unknown> = {}) {
    return {
        correo: "negocio@gmail.com", password: "Segura123", confirmPassword: "Segura123", nombre_comercial: "Tacos Don Luis",
        rfc: "", nombre: "luis", apellidoPaterno: "can", cargo_contacto: "dueño", aceptaTerminos: true,
        aceptaNotificacionesEmpleo: true, ...cambios,
    } as DatosRegistroEmpresa;
}

function codigosEnviadosA() {
    return [
        ...mocks.resendSend.mock.calls.map(([correo]) => correo.to),
        ...mocks.sendEmail.mock.calls.map(([correo]) => correo.to),
    ];
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (operacion: (cliente: typeof mocks.tx) => unknown) => operacion(mocks.tx));
    mocks.tx.$queryRaw.mockResolvedValue([]);
    mocks.tx.user.deleteMany.mockResolvedValue({ count: 1 });
    mocks.findUser.mockResolvedValue(null);
    mocks.findEmpresa.mockResolvedValue(null);
    mocks.createUser.mockResolvedValue({ id: 60 });
    mocks.updateUser.mockResolvedValue({});
    mocks.resendSend.mockResolvedValue({ data: { id: "correo" }, error: null });
    mocks.sendEmail.mockResolvedValue({ success: true });
    mocks.hash.mockImplementation(async (password: string) => `hash:${password}`);
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("registrarEmpresa", () => {
    it("RN-CTA-02 RN-EMP-02 una empresa con negocio@gmail.com recibe su código y verifica su cuenta", async () => {
        const resultado = await registrarEmpresa(datosEmpresa());
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=negocio%40gmail.com" });
        expect(codigosEnviadosA()).toEqual(["negocio@gmail.com"]);

        const { data } = mocks.createUser.mock.calls[0][0];
        expect(data).toMatchObject({ correo: "negocio@gmail.com", rol: "EMPRESA", password_hash: "hash:Segura123" });
        mocks.findUser.mockResolvedValue({ id: 60, correo: data.correo, rol: "EMPRESA", verifiedAt: null, otpCode: data.otpCode, otpExpiresAt: data.otpExpiresAt });

        expect(await verificarOTPAction("Negocio@Gmail.com", data.otpCode)).toEqual({ success: true, rol: "EMPRESA", redirect: null });
        expect(mocks.findUser).toHaveBeenLastCalledWith({ where: { correo: "negocio@gmail.com" } });
        expect(mocks.updateUser).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 60 }, data: expect.objectContaining({ verifiedAt: ahora }) }));
        expect(mocks.createSession).toHaveBeenCalledWith(60);
    });

    it("RN-CTA-07 guarda el correo de la empresa sin espacios y en minúsculas, y el RFC en mayúsculas", async () => {
        await registrarEmpresa(datosEmpresa({ correo: "  RH@Acme.COM ", rfc: "aaa010101aaa" }));
        const { data } = mocks.createUser.mock.calls[0][0];
        expect(data.correo).toBe("rh@acme.com");
        expect(data.empresa.create).toMatchObject({ rfc: "AAA010101AAA", nombre_comercial: "Tacos Don Luis", nombre: "Luis", cargo_contacto: "Dueño" });
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: "rh@acme.com" } });
        expect(mocks.cookieSet).toHaveBeenCalledWith("registro_pendiente", "rh@acme.com", expect.objectContaining({ httpOnly: true }));
    });

    it.each([
        ["un correo sin @", { correo: "negocio.gmail.com" }, "Correo inválido"],
        ["una contraseña corta", { password: "a" }, "La contraseña debe tener al menos 8 caracteres"],
        ["un RFC inválido", { rfc: "RFC" }, "RFC inválido"],
        ["sin nombre comercial", { nombre_comercial: " " }, "El nombre comercial es requerido"],
        ["sin cargo", { cargo_contacto: undefined }, "El cargo es requerido"],
        ["sin aceptar los términos", { aceptaTerminos: false }, "La empresa debe aceptar el Aviso de Privacidad"],
    ])("RN-CTA-07 con %s no crea nada y dice qué falta", async (_caso, cambio, mensaje) => {
        const resultado = await registrarEmpresa(datosEmpresa(cambio));
        expect(resultado.success).toBe(false);
        expect(resultado.error).toContain(mensaje);
        expect(mocks.findUser).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
        expect(mocks.resendSend).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 registrarse otra vez con el correo de un pendiente no cambia su contraseña ni sus datos", async () => {
        mocks.findUser.mockResolvedValue(pendiente());
        const resultado = await registrarEmpresa(datosEmpresa({ correo: OTRA, nombre_comercial: "Intrusa" }));
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=otra%40empresa.com&status=already_sent" });
        expect(mocks.updateUser).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
        expect(mocks.hash).not.toHaveBeenCalled();
        expect(codigosEnviadosA()).toEqual([]);
    });

    it("RN-CTA-06 ignora correoAnterior: no borra el registro pendiente que indique", async () => {
        const resultado = await registrarEmpresa(datosEmpresa({ correoAnterior: OTRA }));
        expect(resultado.success).toBe(true);
        expect(mocks.findUser).toHaveBeenCalledTimes(1);
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: "negocio@gmail.com" } });
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 DEC-074 con el código vigente, el RFC de otro registro no continúa ni revela su correo", async () => {
        mocks.findEmpresa.mockResolvedValue({ rfc: "AAA010101AAA", usuario: pendiente() });
        const resultado = await registrarEmpresa(datosEmpresa({ rfc: "AAA010101AAA" }));
        expect(resultado).toEqual({ success: false, error: AVISO_RFC_PENDIENTE });
        expect(JSON.stringify(resultado)).not.toContain(OTRA);
        expect(codigosEnviadosA()).toEqual([]);
        expect(mocks.updateUser).not.toHaveBeenCalled();
        expect(mocks.cookieSet).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 DEC-074 cuando vence su código, el RFC se libera y el registro nuevo continúa", async () => {
        const anterior = pendiente({ otpExpiresAt: vencido });
        mocks.findEmpresa.mockResolvedValue({ rfc: "AAA010101AAA", usuario: anterior });
        mocks.tx.user.findUnique.mockResolvedValue(anterior);
        const resultado = await registrarEmpresa(datosEmpresa({ rfc: "AAA010101AAA" }));
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=negocio%40gmail.com" });
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: {
            id: 9, verifiedAt: null, otpExpiresAt: { equals: vencido, lt: ahora },
        } });
        expect(codigosEnviadosA()).toEqual(["negocio@gmail.com"]);
    });

    it("rechaza el RFC de una empresa verificada", async () => {
        mocks.findEmpresa.mockResolvedValue({ rfc: "AAA010101AAA", usuario: pendiente({ verifiedAt: ahora }) });
        expect(await registrarEmpresa(datosEmpresa({ rfc: "AAA010101AAA" }))).toEqual({
            success: false, error: "Este RFC ya está registrado por otra empresa.",
        });
        expect(mocks.createUser).not.toHaveBeenCalled();
    });
});
