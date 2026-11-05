import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { puedeAcceder, type AccionAdministrativa } from "@/lib/permisosAdmin";

/**
 * Revisión propia de cada página del panel: no basta con el layout, porque una navegación del cliente
 * puede pedir solo la página. Sin sesión de admin o sin el permiso, manda al inicio del panel.
 */
export async function exigirPermisoAdmin(accion: AccionAdministrativa): Promise<number> {
    const session = await getSession();
    const usuario = session?.userId
        ? await prisma.user.findUnique({
              where: { id: session.userId },
              select: { id: true, rol: true, admin: { select: { esSuperAdmin: true } } },
          })
        : null;
    if (!usuario || usuario.rol !== "ADMIN" || !usuario.admin ||
        !puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, accion)) {
        redirect("/admin");
    }
    return usuario.id;
}
