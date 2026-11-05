import { NextResponse } from "next/server";
import { z } from "zod";
import { RESPUESTA_RECUPERACION, solicitarEnlaceRecuperacion } from "@/lib/auth/recuperacion";

export const dynamic = "force-dynamic";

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
 * POST /api/v1/auth/forgot-password — Solicita el enlace de recuperación. Misma lógica que la web
 * (`solicitarEnlaceRecuperacion`): la respuesta es la misma exista o no el correo, aunque se haya
 * pedido hace poco o no se haya podido enviar (HZ-11).
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = z.object({ email: z.string().email("Correo inválido") }).safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Por favor introduce un correo válido." }, { status: 400 });
        }
        await solicitarEnlaceRecuperacion(parsed.data.email.toLowerCase().trim(), buildAppUrl(request));
        return NextResponse.json({ success: true, message: RESPUESTA_RECUPERACION });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/forgot-password:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
