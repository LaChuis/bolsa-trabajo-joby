import { Metadata } from "next";
import { obtenerReportesAdminAction } from "@/actions/comunidad/moderacion";
import ModeracionCasosClient from "@/components/admin/ModeracionCasosClient";
import { ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { puedeAcceder } from "@/lib/permisosAdmin";

export const metadata: Metadata = {
    title: "Panel de Moderación | Joby UTCH",
    description: "Revisión de reportes, evidencia inmutable y resoluciones de casos de la comunidad.",
};

export const dynamic = "force-dynamic";

export default async function ModeracionAdminPage() {
    const session = await getSession();
    const usuario = session?.userId
        ? await prisma.user.findUnique({
              where: { id: session.userId },
              select: { rol: true, admin: { select: { esSuperAdmin: true } } },
          })
        : null;
    if (!usuario || usuario.rol !== "ADMIN" || !usuario.admin) {
        redirect("/admin");
    }
    if (!puedeAcceder({ rol: usuario.rol, esSuperAdmin: usuario.admin.esSuperAdmin }, "admin.moderacion.ver")) {
        redirect("/admin");
    }

    const res = await obtenerReportesAdminAction();
    const reportes = res.reportes || [];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
                <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 rounded-full mb-1.5">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Administración y Seguridad</span>
                    </div>
                    <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
                        Casos de Moderación Comunitaria
                    </h1>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Gestión de reportes sobre publicaciones y perfiles con evidencia congelada y trazabilidad obligatoria.
                    </p>
                </div>
            </div>

            <ModeracionCasosClient reportesIniciales={reportes} />
        </div>
    );
}
