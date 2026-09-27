import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { UsuarioAutenticado } from "@/lib/auth/requireUser";

/**
 * Obtiene o crea de forma perezosa el PerfilComunidad de la identidad activa (Estudiante o Empresa).
 * Respeta los valores por defecto seguros (presenciaSocialActiva: false).
 * Envuelta en React.cache para deduplicar llamadas dentro del mismo request.
 */
export const obtenerOCrearPerfilComunidad = cache(async (usuario: UsuarioAutenticado) => {
    if (usuario.estudiante) {
        let perfil = await prisma.perfilComunidad.findUnique({
            where: { estudianteId: usuario.estudiante.id }
        });
        if (!perfil) {
            perfil = await prisma.perfilComunidad.create({
                data: {
                    estudianteId: usuario.estudiante.id,
                    presenciaSocialActiva: false,
                    permitirPropuestas: false,
                    mostrarEnInternet: false,
                }
            });
        }
        return { perfil, tipo: "ESTUDIANTE" as const, entidadId: usuario.estudiante.id };
    }

    if (usuario.empresa) {
        let perfil = await prisma.perfilComunidad.findUnique({
            where: { empresaId: usuario.empresa.id }
        });
        if (!perfil) {
            perfil = await prisma.perfilComunidad.create({
                data: {
                    empresaId: usuario.empresa.id,
                    // Las empresas aprobadas tienen presencia activa por defecto para que los alumnos las descubran
                    presenciaSocialActiva: usuario.empresa.estatus_verificacion === "APROBADA",
                    permitirPropuestas: true,
                    mostrarEnInternet: true,
                }
            });
        }
        return { perfil, tipo: "EMPRESA" as const, entidadId: usuario.empresa.id };
    }

    return null;
});

/**
 * Verifica si existe un bloqueo bilateral activo entre dos perfiles.
 */
export async function existeBloqueoBilateral(perfilAId: number, perfilBId: number): Promise<boolean> {
    const bloqueo = await prisma.bloqueo.findFirst({
        where: {
            OR: [
                { bloqueadorPerfilId: perfilAId, bloqueadoPerfilId: perfilBId },
                { bloqueadorPerfilId: perfilBId, bloqueadoPerfilId: perfilAId },
            ]
        }
    });
    return bloqueo !== null;
}
