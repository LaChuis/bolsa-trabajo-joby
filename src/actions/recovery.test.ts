import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findToken: vi.fn(), transaction: vi.fn(), quitarBloqueos: vi.fn(), updateUser: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: {
    passwordResetToken: { findUnique: mocks.findToken, delete: vi.fn() },
    user: { update: mocks.updateUser },
    $transaction: mocks.transaction,
} }));
vi.mock("@/lib/mail", () => ({ sendEmail: vi.fn() }));
vi.mock("bcryptjs", () => ({ default: { genSalt: vi.fn(async () => "sal"), hash: vi.fn(async () => "hash-nuevo") } }));
vi.mock("@/lib/auth/limiteIntentos", () => ({ quitarBloqueosLogin: mocks.quitarBloqueos }));
const OPERACION_QUITAR_BLOQUEOS = { operacion: "quitar bloqueos" };

import { resetPasswordAction } from "./recovery";

beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockResolvedValue([]);
});

describe("restablecer la contraseña (RN-CTA-18)", () => {
    it("RN-CTA-18 restablecer la contraseña quita el bloqueo del login, así nadie deja fuera al dueño a propósito", async () => {
        mocks.findToken.mockResolvedValue({ id: 1, email: "ana@utchetumal.edu.mx", expiresAt: new Date(Date.now() + 60_000) });
        mocks.quitarBloqueos.mockReturnValue(OPERACION_QUITAR_BLOQUEOS);
        expect(await resetPasswordAction("token", "NuevaClave1")).toEqual({ success: true });
        expect(mocks.quitarBloqueos).toHaveBeenCalledWith("ana@utchetumal.edu.mx");
        // Va en la misma transacción que el cambio de contraseña: o pasan las dos cosas o ninguna
        expect(mocks.transaction.mock.calls[0][0]).toContain(OPERACION_QUITAR_BLOQUEOS);
    });

    it("RN-CTA-17 restablecer la contraseña cierra todas las sesiones abiertas", async () => {
        mocks.findToken.mockResolvedValue({ id: 1, email: "ana@utchetumal.edu.mx", expiresAt: new Date(Date.now() + 60_000) });
        await resetPasswordAction("token", "NuevaClave1");
        expect(mocks.updateUser).toHaveBeenCalledWith({
            where: { correo: "ana@utchetumal.edu.mx" },
            data: { password_hash: "hash-nuevo", sesionVersion: { increment: 1 } },
        });
    });

    it("con un enlace inválido no quita nada", async () => {
        mocks.findToken.mockResolvedValue(null);
        expect(await resetPasswordAction("token", "NuevaClave1")).toEqual({ error: "El enlace es inválido o ya ha sido utilizado." });
        expect(mocks.quitarBloqueos).not.toHaveBeenCalled();
    });
});
