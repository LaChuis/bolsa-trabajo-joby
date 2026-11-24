import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { cuentaUtilizable } from "@/lib/auth/estadoCuenta";
import { SELECT_DATOS_ACADEMICOS, datosAcademicos } from "@/lib/estudiantes/datosAcademicos";
import { marcarPerfilCompletoSiAplica } from "@/lib/syncPerfilEstudiante";

export const dynamic = "force-dynamic";

// Perfil del estudiante para la app móvil (commit f502330, adaptado a develop). Como las demás rutas de `/api/v1`, pide
// Authorization: Bearer <token>, rol ESTUDIANTE y la cuenta activa (DEC-014: el estado se lee de `estadoCuenta`).

const NO_AUTORIZADO = "No autorizado o perfil no encontrado";

async function estudianteDeLaSesion(
    request: Request,
): Promise<{ respuesta: NextResponse } | { usuarioId: number; correo: string; estudianteId: number }> {
    const session = await getSession(request);
    if (!session?.userId) return { respuesta: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, correo: true, rol: true, estadoCuenta: true, estudiante: { select: { id: true } } },
    });
    if (!usuario || usuario.rol !== "ESTUDIANTE" || !cuentaUtilizable(usuario.estadoCuenta) || !usuario.estudiante) {
        return { respuesta: NextResponse.json({ error: NO_AUTORIZADO }, { status: 403 }) };
    }
    return { usuarioId: usuario.id, correo: usuario.correo, estudianteId: usuario.estudiante.id };
}

/**
 * GET /api/v1/perfil — los datos académicos del estudiante (matrícula, periodo, carrera y universidad) y los de su
 * perfil. El CV no viaja: `tieneCV` dice si hay uno y se descarga con `GET /api/v1/cv`.
 */
export async function GET(request: Request): Promise<NextResponse> {
    try {
        const sesion = await estudianteDeLaSesion(request);
        if ("respuesta" in sesion) return sesion.respuesta;

        const est = await prisma.estudiante.findUnique({
            where: { id: sesion.estudianteId },
            select: {
                ...SELECT_DATOS_ACADEMICOS,
                estado: true, municipio: true, bio: true, habilidades: true, idiomas: true, reubicacion: true,
                tipos_contrato: true, perfil_completado_at: true, cvArchivoId: true,
            },
        });
        if (!est) return NextResponse.json({ error: NO_AUTORIZADO }, { status: 403 });

        return NextResponse.json({
            success: true,
            data: {
                ...datosAcademicos(est),
                usuarioId: sesion.usuarioId,
                correo: sesion.correo,
                estado: est.estado,
                municipio: est.municipio,
                bio: est.bio,
                habilidades: est.habilidades,
                idiomas: est.idiomas,
                reubicacion: est.reubicacion,
                tipos_contrato: est.tipos_contrato,
                perfil_completado_at: est.perfil_completado_at,
                tieneCV: est.cvArchivoId !== null,
            },
        });
    } catch (error) {
        console.error("Error en GET /api/v1/perfil:", error instanceof Error ? error.message : error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);
const lista = z.array(texto(100)).max(50, "Máximo 50 elementos").transform((l) => l.filter((e) => e.length > 0));
const ActualizarPerfilSchema = z.object({
    bio: texto(1000).optional(),
    habilidades: lista.optional(),
    idiomas: lista.optional(),
    municipio: texto(100).optional(),
    estado: texto(100).optional(),
}).strict();

/** Igual que el paso 2 del perfil en la web: cada habilidad con mayúscula inicial. */
function normalizarHabilidad(habilidad: string): string {
    return habilidad.charAt(0).toUpperCase() + habilidad.slice(1).toLowerCase();
}

/**
 * PATCH /api/v1/perfil — actualiza la biografía, las habilidades, los idiomas y la ubicación. Después revisa si el
 * perfil quedó completo, como la web.
 */
export async function PATCH(request: Request): Promise<NextResponse> {
    try {
        const sesion = await estudianteDeLaSesion(request);
        if ("respuesta" in sesion) return sesion.respuesta;

        const parsed = ActualizarPerfilSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
        }
        const { bio, habilidades, idiomas, municipio, estado } = parsed.data;

        const actualizado = await prisma.estudiante.update({
            where: { id: sesion.estudianteId },
            data: {
                ...(bio !== undefined ? { bio } : {}),
                ...(habilidades !== undefined ? { habilidades: habilidades.map(normalizarHabilidad) } : {}),
                ...(idiomas !== undefined ? { idiomas } : {}),
                ...(municipio !== undefined ? { municipio } : {}),
                ...(estado !== undefined ? { estado } : {}),
            },
            select: { id: true, bio: true, habilidades: true, idiomas: true, municipio: true, estado: true },
        });
        await marcarPerfilCompletoSiAplica(sesion.estudianteId);

        return NextResponse.json({ success: true, data: actualizado });
    } catch (error) {
        console.error("Error en PATCH /api/v1/perfil:", error instanceof Error ? error.message : error);
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}
