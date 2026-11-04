import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/auth/verify-otp — Verifica el código de 6 dígitos y devuelve JWT.
 * Misma lógica que verificarOTPAction (web) adaptada a móvil.
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = z
            .object({
                email: z.string().trim().toLowerCase().email("Correo inválido"),
                otp: z.string().min(6, "Código inválido").max(6, "Código inválido"),
            })
            .safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
                { status: 400 }
            );
        }
        const { email, otp } = parsed.data;

        const user = await prisma.user.findUnique({ where: { correo: email } });
        if (!user) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
        if (user.verifiedAt) {
            return NextResponse.json({ error: "Este correo ya está verificado." }, { status: 400 });
        }
        if (!user.otpCode || user.otpCode !== otp) {
            return NextResponse.json({ error: "El código es incorrecto." }, { status: 400 });
        }
        if (!user.otpExpiresAt || new Date() > user.otpExpiresAt) {
            await prisma.user.update({
                where: { id: user.id },
                data: { otpCode: null, otpExpiresAt: null },
            });
            return NextResponse.json(
                { error: "El código ha expirado. Solicita uno nuevo." },
                { status: 400 }
            );
        }

        await prisma.user.update({
            where: { id: user.id },
            data: {
                verifiedAt: new Date(),
                otpCode: null,
                otpExpiresAt: null,
                intentos_reenvio: 0,
                ultimo_reenvio_at: null,
            },
        });

        const token = await signSessionToken(user.id);
        return NextResponse.json({
            success: true,
            token,
            tokenType: "Bearer",
            expiresIn: "7d",
            rol: user.rol,
        });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/verify-otp:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
