import { prisma } from "@/lib/prisma";
import { crearIntencionPostular, esRutaInternaPermitida, leerIntencionPostular } from "@/lib/intentPostulacion";
import { perfilListoParaPostular } from "@/lib/perfilEstudiante";

/** Lo que pide `perfilListoParaPostular`, sin traer las experiencias y proyectos completos. */
export const SELECT_PERFIL_PARA_POSTULAR = {
    estado: true, municipio: true, bio: true, habilidades: true, foto_perfil_url: true, cv_url: true,
    perfil_completado_at: true,
    experiencias: { select: { id: true }, take: 1 },
    proyectos: { select: { id: true }, take: 1 },
} as const;

/**
 * RN-CTA-16 (DEC-008): a dónde va un estudiante que acaba de verificar su cuenta con una vacante
 * guardada. Con el perfil listo, a la vacante; si no, a completar su perfil, con la promesa de
 * regresarlo a la vacante al terminar. Sin vacante guardada, `null`.
 */
export async function destinoTrasVerificar(usuarioId: number): Promise<string | null> {
    const intencion = await leerIntencionPostular();
    if (!intencion || !esRutaInternaPermitida(intencion.redirect)) return null;

    const estudiante = await prisma.estudiante.findUnique({ where: { usuarioId }, select: SELECT_PERFIL_PARA_POSTULAR });
    if (!estudiante) return null;
    if (perfilListoParaPostular(estudiante)) return intencion.redirect;

    await crearIntencionPostular({ ...intencion, regresarAlCompletar: true });
    return "/perfil";
}
