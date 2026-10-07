import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

function getCooldownDuration(attempts: number): number {
    switch (attempts) {
        case 0: return 60 * 1000;
        case 1: return 5 * 60 * 1000;
        case 2: return 15 * 60 * 1000;
        case 3: return 60 * 60 * 1000;
        default: return -1;
    }
}

function buildAppUrl(request: Request) {
    return (
        process.env.NEXT_PUBLIC_APP_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
            : process.env.VERCEL_URL
              ? `https://${process.env.VERCEL_URL}`
              : new URL(request.url).origin)
    );
}

/**
 * POST /api/v1/auth/verify-otp/reenviar — Reenvía el código OTP (con cooldown).
 * Misma lógica que reenviarOTPAction (web) adaptada a móvil.
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = z.object({ email: z.string().email("Correo inválido") }).safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
        }
        const { email } = parsed.data;

        const user = await prisma.user.findUnique({ where: { correo: email } });
        if (!user) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
        if (user.verifiedAt) {
            return NextResponse.json({ error: "Usuario ya está verificado." }, { status: 400 });
        }

        if (user.ultimo_reenvio_at) {
            const msSinceLastSend = Date.now() - user.ultimo_reenvio_at.getTime();
            const cooldownMs = getCooldownDuration(user.intentos_reenvio);
            if (cooldownMs === -1) {
                return NextResponse.json(
                    { error: "Has excedido el número máximo de reenvíos. Bloqueado por seguridad." },
                    { status: 429 }
                );
            }
            if (msSinceLastSend < cooldownMs) {
                const secondsLeft = Math.ceil((cooldownMs - msSinceLastSend) / 1000);
                return NextResponse.json(
                    { error: `Debes esperar ${secondsLeft} segundos antes de solicitar otro código.`, tiempo_restante: secondsLeft },
                    { status: 429 }
                );
            }
        }

        const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 15 * 60 * 1000);

        await prisma.user.update({
            where: { id: user.id },
            data: {
                otpCode: newOtp,
                otpExpiresAt: expires,
                ultimo_reenvio_at: new Date(),
                intentos_reenvio: { increment: 1 },
            },
        });

        const resMail = await sendEmail({
            to: email,
            subject: "Tu nuevo código de verificación - Joby",
            title: "Verifica tu identidad",
            message: `Tu nuevo código de 6 dígitos:\n\n${newOtp}\n\nEste código expira automáticamente en 15 minutos.`,
            buttonText: "Ir a verificar mi cuenta",
            buttonUrl: `${buildAppUrl(request)}/verificar-correo?email=${encodeURIComponent(email)}`,
            type: "SUCCESS",
        });

        if (!resMail.success) {
            console.error("Resend Error Reenviar OTP (móvil):", resMail.error);
            return NextResponse.json({ error: `No se pudo enviar el correo: ${resMail.error}` }, { status: 502 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/verify-otp/reenviar:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
