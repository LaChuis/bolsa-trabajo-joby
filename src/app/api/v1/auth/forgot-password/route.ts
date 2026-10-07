import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, hashToken } from "@/lib/utils/crypto";
import { sendEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

const TOKEN_EXPIRY_MINUTES = 15;
const RATE_LIMIT_MINUTES = 2;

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
 * POST /api/v1/auth/forgot-password — Solicita el enlace de recuperación.
 * Misma lógica que requestPasswordResetAction (web): anti-enumeración,
 * rate-limit 2 min, token de un solo uso válido 15 min enviado por Resend.
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = z.object({ email: z.string().email("Correo inválido") }).safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Por favor introduce un correo válido." }, { status: 400 });
        }
        const normalizedEmail = parsed.data.email.toLowerCase().trim();

        const user = await prisma.user.findUnique({
            where: { correo: normalizedEmail },
            include: { estudiante: true, empresa: true, admin: true },
        });

        // Anti-enumeración: respuesta genérica si no existe.
        if (!user) {
            await new Promise((resolve) => setTimeout(resolve, 400));
            return NextResponse.json({
                success: true,
                message: "Si el correo está registrado, recibirás un enlace de recuperación.",
            });
        }

        const existingRequest = await prisma.passwordResetToken.findUnique({
            where: { email: normalizedEmail },
        });

        if (existingRequest) {
            const minutesPassed = (Date.now() - existingRequest.createdAt.getTime()) / (1000 * 60);
            if (minutesPassed < RATE_LIMIT_MINUTES) {
                return NextResponse.json(
                    {
                        error: `Has solicitado un enlace recientemente. Por favor espera ${Math.ceil(RATE_LIMIT_MINUTES - minutesPassed)} minuto(s) antes de intentar de nuevo.`,
                    },
                    { status: 429 }
                );
            }
        }

        const rawToken = generateSecureToken();
        const tokenHash = hashToken(rawToken);
        const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_MINUTES * 60 * 1000);

        await prisma.passwordResetToken.upsert({
            where: { email: normalizedEmail },
            update: { tokenHash, expiresAt, createdAt: new Date() },
            create: { email: normalizedEmail, tokenHash, expiresAt },
        });

        const resetUrl = `${buildAppUrl(request)}/recuperar-contrasena/confirmar?token=${rawToken}`;

        let mailSubject = "Recupera tu contraseña - Joby";
        let mailTitle = "Restablece tu contraseña";
        let mailMessage = "";
        let mailType: "SUCCESS" | "INFO" = "SUCCESS";

        if (user.rol === "EMPRESA") {
            const nombre = user.empresa?.nombre || "";
            mailType = "INFO";
            mailSubject = "Recuperación de contraseña empresarial - Joby";
            mailTitle = "Acceso Empresarial";
            mailMessage = `Estimado(a) ${nombre || "Reclutador"},\n\nDetectamos una solicitud para restablecer la contraseña de tu cuenta de empresa en Joby.\n\nPara continuar, haz clic en el botón de abajo. Este enlace es válido por ${TOKEN_EXPIRY_MINUTES} minutos y solo puede ser usado una vez.`;
        } else if (user.rol === "ESTUDIANTE") {
            const nombre = user.estudiante?.nombre || "";
            mailSubject = "Recupera tu contraseña - Joby";
            mailTitle = "Restablece tu contraseña";
            mailMessage = `Hola ${nombre || "Estudiante"},\n\nRecibimos una solicitud para restablecer la contraseña de tu cuenta en Joby.\n\nPara continuar, haz clic en el botón de abajo. Este enlace es válido por ${TOKEN_EXPIRY_MINUTES} minutos y solo puede ser usado una vez.`;
        } else {
            const nombre = user.admin?.nombre || "";
            mailSubject = "Recuperación de contraseña administrativa - Joby";
            mailTitle = "Restablecer contraseña de administrador";
            mailMessage = `Hola ${nombre || "Administrador"},\n\nSe ha solicitado un restablecimiento de contraseña para tu cuenta de Joby.\n\nPara continuar, haz clic en el botón de abajo. Este enlace es válido por ${TOKEN_EXPIRY_MINUTES} minutos.`;
        }

        const mailResponse = await sendEmail({
            to: normalizedEmail,
            subject: mailSubject,
            title: mailTitle,
            message: mailMessage,
            buttonText: "Restablecer Contraseña",
            buttonUrl: resetUrl,
            type: mailType,
        });

        if (!mailResponse.success) {
            console.error("Error al enviar email de recuperación (móvil):", mailResponse.error);
            return NextResponse.json(
                { error: "Hubo un problema al enviar el correo. Por favor, intenta más tarde." },
                { status: 502 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Si el correo está registrado, recibirás un enlace de recuperación.",
        });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/forgot-password:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
