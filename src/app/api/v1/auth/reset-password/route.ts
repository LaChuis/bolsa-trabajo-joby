import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/utils/crypto";
import { quitarBloqueosLogin } from "@/lib/auth/limiteIntentos";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/auth/reset-password — Cambia la contraseña con un token válido.
 * Misma lógica que resetPasswordAction (web): token de un solo uso, expira,
 * se consume en transacción atómica junto con el cambio de contraseña.
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = z
            .object({
                token: z.string().min(1, "Token inválido o ausente"),
                passwordNueva: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
            })
            .safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
                { status: 400 }
            );
        }
        const { token, passwordNueva } = parsed.data;

        const hashedQueryToken = hashToken(token);
        const resetRecord = await prisma.passwordResetToken.findUnique({
            where: { tokenHash: hashedQueryToken },
        });

        if (!resetRecord) {
            return NextResponse.json(
                { error: "El enlace es inválido o ya ha sido utilizado." },
                { status: 400 }
            );
        }

        if (new Date() > resetRecord.expiresAt) {
            await prisma.passwordResetToken.delete({ where: { id: resetRecord.id } }).catch(() => {});
            return NextResponse.json(
                { error: "El enlace ha expirado. Por favor, solicita uno nuevo." },
                { status: 400 }
            );
        }

        const salt = await bcrypt.genSalt(10);
        const newPasswordHash = await bcrypt.hash(passwordNueva, salt);

        await prisma.$transaction([
            prisma.user.update({
                where: { correo: resetRecord.email },
                // RN-CTA-17: igual que en la web, cierra todas las sesiones abiertas
                data: { password_hash: newPasswordHash, sesionVersion: { increment: 1 } },
            }),
            prisma.passwordResetToken.delete({
                where: { id: resetRecord.id },
            }),
            // RN-CTA-18: igual que en la web, quita los bloqueos del login de esa cuenta
            quitarBloqueosLogin(resetRecord.email),
        ]);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/reset-password:", error);
        return NextResponse.json({ error: "Error al actualizar la contraseña" }, { status: 500 });
    }
}
