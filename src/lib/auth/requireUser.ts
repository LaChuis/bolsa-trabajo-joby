import { cache } from "react";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { RolUsuario } from "@prisma/client";

export interface UsuarioAutenticado {
    id: number;
    correo: string;
    rol: RolUsuario;
    activo: boolean;
    verifiedAt: Date | null;
    deletedAt: Date | null;
    estudiante?: any;
    empresa?: any;
    admin?: any;
}

interface OpcionesUsuarioAutenticado {
    rolesPermitidos?: RolUsuario[];
    exigirVerificado?: boolean;
    incluirDetalles?: boolean;
}

/**
 * Obtiene el usuario autenticado verificando sesión y estado en base de datos.
 * Rechaza si la cuenta está inactiva, eliminada (soft delete) o no verificada.
 *
 * Envuelto en React.cache() para deduplicar llamadas idénticas dentro del mismo
 * request (layout + page, layout + action) sin cambiar el comportamiento.
 */
export const getUsuarioAutenticado = cache(async (
    opciones?: OpcionesUsuarioAutenticado
): Promise<UsuarioAutenticado | null> => {
    const session = await getSession();
    if (!session?.userId) return null;

    const incluirDetalles = opciones?.incluirDetalles ?? true;

    const usuario = await prisma.user.findUnique({
        where: { id: session.userId },
        include: incluirDetalles ? {
            estudiante: {
                include: {
                    universidad: true,
                    carrera: true,
                    experiencias: { orderBy: { fechaInicio: "desc" } },
                    experienciasAcreditadas: {
                        where: { postulacionId: null },
                        orderBy: { fechaInicio: "desc" },
                    },
                    proyectos: { orderBy: { fechaInicio: "desc" } },
                    educacion_extra: { orderBy: { año: "desc" } },
                },
            },
            empresa: true,
            admin: true,
        } : {
            estudiante: true,
            empresa: true,
            admin: true,
        },
    });

    if (!usuario) return null;

    // Regla H08: Comprobar activo y no eliminado
    if (!usuario.activo || usuario.deletedAt !== null) {
        return null;
    }

    // Comprobar verificación de email si se exige (default true)
    const exigirVerificado = opciones?.exigirVerificado ?? true;
    if (exigirVerificado && !usuario.verifiedAt) {
        return null;
    }

    // Comprobar roles permitidos
    if (opciones?.rolesPermitidos && !opciones.rolesPermitidos.includes(usuario.rol)) {
        return null;
    }

    return usuario;
});
