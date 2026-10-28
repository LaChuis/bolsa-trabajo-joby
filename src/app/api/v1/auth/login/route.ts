import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
    email: z.string().email("Correo inválido"),
    password: z.string().min(1, "La contraseña es obligatoria"),
    tipo: z.enum(["estudiante", "empresa", "admin"]).default("estudiante"),
});

/**
 * POST /api/v1/auth/login — Inicio de sesión para app móvil.
 * Misma lógica que loginAction (web) pero devuelve JWT Bearer en JSON
 * en lugar de setear cookie httpOnly.
 */
export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = loginSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
                { status: 400 }
            );
        }
        const { email, password, tipo } = parsed.data;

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

        if (!user) {
            return NextResponse.json({ error: "Credenciales incorrectas." }, { status: 401 });
        }

        if (tipo === "admin" && user.rol !== "ADMIN") {
            return NextResponse.json(
                { error: "Este correo no tiene permisos de administrador." },
                { status: 403 }
            );
        }
        if (tipo === "empresa" && user.rol !== "EMPRESA") {
            return NextResponse.json(
                { error: "Este correo no está registrado como empresa. ¿Intentaste iniciar sesión como estudiante?" },
                { status: 403 }
            );
        }
        if (tipo === "estudiante" && user.rol !== "ESTUDIANTE") {
            return NextResponse.json(
                { error: "Este correo no está registrado como estudiante. ¿Intentaste iniciar sesión como empresa?" },
                { status: 403 }
            );
        }

        const passwordMatch = await bcrypt.compare(password, user.password_hash);
        if (!passwordMatch) {
            return NextResponse.json({ error: "Credenciales incorrectas." }, { status: 401 });
        }

        if (user.deletedAt) {
            const scheduledDate = user.scheduledDeletionAt
                ? new Date(user.scheduledDeletionAt)
                : new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
            return NextResponse.json(
                {
                    error: "Cuenta suspendida",
                    suspended: true,
                    email: user.correo,
                    scheduledDeletionAt: scheduledDate.toISOString(),
                },
                { status: 403 }
            );
        }

        // Cuenta sin verificar: la app debe llevar al flujo OTP (verify-otp).
        if ((user.rol === "ESTUDIANTE" || user.rol === "EMPRESA") && !user.verifiedAt) {
            if (user.otpExpiresAt && new Date() > user.otpExpiresAt) {
                await prisma.user.update({
                    where: { id: user.id },
                    data: {
                        otpCode: null,
                        otpExpiresAt: null,
                        intentos_reenvio: 0,
                        ultimo_reenvio_at: null,
                    },
                });
            }
            return NextResponse.json(
                {
                    error: "Cuenta sin verificar",
                    requiereVerificacion: true,
                    email: user.correo,
                },
                { status: 403 }
            );
        }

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
        console.error("Error en POST /api/v1/auth/login:", error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
