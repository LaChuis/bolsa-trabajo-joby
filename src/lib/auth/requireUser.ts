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

/**
 * Obtiene el usuario autenticado verificando sesión y estado en base de datos.
 * Rechaza si la cuenta está inactiva, eliminada (soft delete) o no verificada.
 */
export async function getUsuarioAutenticado(opciones?: {
    rolesPermitidos?: RolUsuario[];
    exigirVerificado?: boolean;
    incluirDetalles?: boolean;
}): Promise<UsuarioAutenticado | null> {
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
}
