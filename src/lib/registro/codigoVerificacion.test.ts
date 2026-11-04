import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const mocks = vi.hoisted(() => ({ update: vi.fn(), updateMany: vi.fn(), sendEmail: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { user: { update: mocks.update, updateMany: mocks.updateMany } } }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("./accesoPendiente", () => ({ crearEnlaceVerificacion: vi.fn(async () => "http://localhost:3000/verificar-correo/abrir?token=firmado") }));

import {
    CODIGO_AGOTADO, CODIGO_VENCIDO, MAX_INTENTOS_CODIGO, REENVIOS_AGOTADOS, codigoUtilizable, comprobarCodigo,
    esperaDeReenvioMs, nuevoCodigo, reenviarCodigo, segundosParaReenviar,
} from "./codigoVerificacion";

const ahora = new Date("2026-11-04T12:00:00Z");
const vigente = new Date("2026-11-04T12:10:00Z");
const MIN = 60_000;

function pendiente(cambios: Record<string, unknown> = {}) {
    return {
        id: 3, correo: "ana@utchetumal.edu.mx", rol: "ESTUDIANTE", verifiedAt: null, otpCode: "123456", otpExpiresAt: vigente,
        intentos_otp_fallidos: 0, intentos_reenvio: 0, ultimo_reenvio_at: new Date("2026-11-04T11:55:00Z"),
        ...cambios,
    } as unknown as Parameters<typeof reenviarCodigo>[0];
}

function noEncontrado() {
    return new Prisma.PrismaClientKnownRequestError("No record", { code: "P2025", clientVersion: "6" });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.sendEmail.mockResolvedValue({ success: true });
});
afterEach(() => { vi.useRealTimers(); });

describe("espera de reenvío", () => {
    it("RN-CTA-04 1 min → 5 min → 15 min → 1 h → bloqueado", () => {
        expect([0, 1, 2, 3, 4, 9].map(esperaDeReenvioMs)).toEqual([MIN, 5 * MIN, 15 * MIN, 60 * MIN, null, null]);
    });

    it("RN-CTA-04 cuenta desde el último código enviado", () => {
        expect(segundosParaReenviar({ intentos_reenvio: 1, ultimo_reenvio_at: new Date(ahora.getTime() - 2 * MIN) }, ahora)).toBe(180);
        expect(segundosParaReenviar({ intentos_reenvio: 1, ultimo_reenvio_at: new Date(ahora.getTime() - 6 * MIN) }, ahora)).toBe(0);
        expect(segundosParaReenviar({ intentos_reenvio: 0, ultimo_reenvio_at: null }, ahora)).toBe(0);
        expect(segundosParaReenviar({ intentos_reenvio: 4, ultimo_reenvio_at: null }, ahora)).toBeNull();
    });
});

describe("código nuevo (RN-CTA-04)", () => {
    it("RN-CTA-04 son 6 dígitos, vence a los 15 minutos y da 5 intentos", () => {
        const codigo = nuevoCodigo(ahora);
        expect(codigo.otpCode).toMatch(/^\d{6}$/);
        expect(codigo.otpExpiresAt).toEqual(new Date(ahora.getTime() + 15 * MIN));
        expect(codigo.intentos_otp_fallidos).toBe(0);
        expect(MAX_INTENTOS_CODIGO).toBe(5);
    });

    it("RN-CTA-04 un código con 5 fallos ya no sirve, aunque no haya vencido", () => {
        expect(codigoUtilizable({ otpCode: "1", otpExpiresAt: vigente, intentos_otp_fallidos: 4 }, ahora)).toBe(true);
        expect(codigoUtilizable({ otpCode: "1", otpExpiresAt: vigente, intentos_otp_fallidos: 5 }, ahora)).toBe(false);
        expect(codigoUtilizable({ otpCode: "1", otpExpiresAt: new Date(ahora.getTime() - 1), intentos_otp_fallidos: 0 }, ahora)).toBe(false);
    });
});

describe("reenviarCodigo (RN-CTA-04, HZ-93)", () => {
    it("RN-CTA-04 respeta la espera y no genera otro código", async () => {
        expect(await reenviarCodigo(pendiente({ intentos_reenvio: 1, ultimo_reenvio_at: new Date("2026-11-04T11:58:00Z") }))).toEqual({
            ok: false, tiempo_restante: 180, error: "Debes esperar 180 segundos antes de solicitar otro código.",
        });
        expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-04 con los reenvíos agotados, bloquea", async () => {
        expect(await reenviarCodigo(pendiente({ intentos_reenvio: 4 }))).toEqual({ ok: false, bloqueado: true, error: REENVIOS_AGOTADOS });
        expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-04 un código nuevo vuelve a dar 5 intentos y va al dueño con el enlace firmado", async () => {
        expect(await reenviarCodigo(pendiente({ intentos_otp_fallidos: 5 }))).toEqual({ ok: true });
        const { where, data } = mocks.updateMany.mock.calls[0][0];
        expect(where).toEqual({ id: 3, verifiedAt: null, intentos_reenvio: 0, ultimo_reenvio_at: new Date("2026-11-04T11:55:00Z") });
        expect(data).toMatchObject({ intentos_otp_fallidos: 0, ultimo_reenvio_at: ahora, intentos_reenvio: { increment: 1 }, otpExpiresAt: new Date(ahora.getTime() + 15 * MIN) });
        expect(mocks.sendEmail).toHaveBeenCalledWith(expect.objectContaining({
            to: "ana@utchetumal.edu.mx", buttonUrl: "http://localhost:3000/verificar-correo/abrir?token=firmado",
        }));
    });

    it("RN-CTA-04 dos reenvíos a la vez: solo uno genera código", async () => {
        mocks.updateMany.mockResolvedValue({ count: 0 });
        expect(await reenviarCodigo(pendiente())).toMatchObject({ ok: false, yaEnviado: true });
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("si el correo no sale, lo dice sin mostrar el error interno", async () => {
        mocks.sendEmail.mockResolvedValue({ success: false, error: "API key inválida" });
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(await reenviarCodigo(pendiente())).toEqual({ ok: false, error: "No se pudo enviar el correo. Intenta de nuevo en unos minutos." });
    });
});

describe("comprobarCodigo (RN-CTA-04, HZ-06)", () => {
    it("RN-CTA-04 cada intento se cuenta antes de comparar, con un tope de 5", async () => {
        mocks.update.mockResolvedValue({ otpCode: "123456", otpExpiresAt: vigente, intentos_otp_fallidos: 1 });
        await comprobarCodigo(pendiente(), "000000");
        expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 3, verifiedAt: null, intentos_otp_fallidos: { lt: 5 } },
            data: { intentos_otp_fallidos: { increment: 1 } },
        }));
    });

    it("RN-CTA-04 un código incorrecto dice cuántos intentos quedan", async () => {
        mocks.update.mockResolvedValue({ otpCode: "123456", otpExpiresAt: vigente, intentos_otp_fallidos: 3 });
        expect(await comprobarCodigo(pendiente(), "000000")).toEqual({ ok: false, incorrecto: true, error: "El código es incorrecto. Te quedan 2 intentos." });
        mocks.update.mockResolvedValue({ otpCode: "123456", otpExpiresAt: vigente, intentos_otp_fallidos: 4 });
        expect(await comprobarCodigo(pendiente(), "000000")).toEqual({ ok: false, incorrecto: true, error: "El código es incorrecto. Te queda 1 intento." });
        expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-04 al quinto fallo el código deja de servir", async () => {
        mocks.update.mockResolvedValue({ otpCode: "123456", otpExpiresAt: vigente, intentos_otp_fallidos: 5 });
        expect(await comprobarCodigo(pendiente(), "000000")).toEqual({ ok: false, agotado: true, error: CODIGO_AGOTADO });
    });

    it("RN-CTA-04 HZ-06 después de 5 fallos, ni el código correcto sirve", async () => {
        mocks.update.mockRejectedValue(noEncontrado());
        expect(await comprobarCodigo(pendiente({ intentos_otp_fallidos: 5 }), "123456")).toEqual({ ok: false, agotado: true, error: CODIGO_AGOTADO });
        expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-04 un código vencido no gasta intentos", async () => {
        expect(await comprobarCodigo(pendiente({ otpExpiresAt: new Date(ahora.getTime() - 1) }), "123456")).toEqual({ ok: false, vencido: true, error: CODIGO_VENCIDO });
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("RN-CTA-04 el código correcto verifica la cuenta y limpia el código y las esperas", async () => {
        mocks.update.mockResolvedValue({ otpCode: "123456", otpExpiresAt: vigente, intentos_otp_fallidos: 2 });
        expect(await comprobarCodigo(pendiente(), "123456")).toEqual({ ok: true });
        expect(mocks.updateMany).toHaveBeenCalledWith({
            where: { id: 3, verifiedAt: null, otpCode: "123456" },
            data: { verifiedAt: ahora, otpCode: null, otpExpiresAt: null, intentos_reenvio: 0, ultimo_reenvio_at: null, intentos_otp_fallidos: 0 },
        });
    });

    it("compara con el código actual de la base, no con el que se leyó antes", async () => {
        mocks.update.mockResolvedValue({ otpCode: "654321", otpExpiresAt: vigente, intentos_otp_fallidos: 1 });
        expect(await comprobarCodigo(pendiente({ otpCode: "123456" }), "123456")).toMatchObject({ ok: false, incorrecto: true });
    });
});
