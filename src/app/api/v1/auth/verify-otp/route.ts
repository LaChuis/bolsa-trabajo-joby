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
                email: z.string().email("Correo inválido"),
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

        const user = await prisma.user.findUnique({
            where: { correo: email },
            include: {
                estudiante: {
                    include: {
                        carrera: true,
                        universidad: true,
                    },
                },
                empresa: true,
            },
        });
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

        const tipoPeriodoTexto = user.estudiante?.universidad?.tipo_periodo
            ? user.estudiante.universidad.tipo_periodo.toLowerCase()
            : "cuatrimestre";

        const estudianteData = user.estudiante
            ? {
                  id: user.estudiante.id,
                  nombre: user.estudiante.nombre,
                  apellidoPaterno: user.estudiante.apellidoPaterno,
                  apellidoMaterno: user.estudiante.apellidoMaterno,
                  nombreCompleto: `${user.estudiante.nombre} ${user.estudiante.apellidoPaterno}${
                      user.estudiante.apellidoMaterno ? ` ${user.estudiante.apellidoMaterno}` : ""
                  }`.trim(),
                  matricula: user.estudiante.matricula,
                  periodo_academico: user.estudiante.periodo_academico,
                  periodo_academico_texto: user.estudiante.periodo_academico
                      ? `${user.estudiante.periodo_academico}° ${tipoPeriodoTexto}`
                      : null,
                  carrera: user.estudiante.carrera
                      ? {
                            id: user.estudiante.carrera.id,
                            nombre: user.estudiante.carrera.nombre,
                        }
                      : null,
                  universidad: user.estudiante.universidad
                      ? {
                            id: user.estudiante.universidad.id,
                            nombre: user.estudiante.universidad.nombre,
                            siglas: user.estudiante.universidad.siglas,
                            tipo_periodo: user.estudiante.universidad.tipo_periodo,
                        }
                      : null,
                  foto_perfil_url: user.estudiante.foto_perfil_url,
                  estatus_academico: user.estudiante.estatus_academico,
              }
            : null;

        return NextResponse.json({
            success: true,
            token,
            tokenType: "Bearer",
            expiresIn: "7d",
            rol: user.rol,
            usuario: {
                id: user.id,
                correo: user.correo,
                nombre:
                    user.estudiante
                        ? `${user.estudiante.nombre} ${user.estudiante.apellidoPaterno}`
                        : user.empresa?.nombre_comercial ?? null,
                estudiante: estudianteData,
            },
        });
    } catch (error) {
        console.error("Error en POST /api/v1/auth/verify-otp:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
