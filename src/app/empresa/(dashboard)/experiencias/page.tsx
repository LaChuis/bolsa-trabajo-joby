import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerSolicitudesValidacionEmpresaAction } from "@/actions/experiencias/confirmacion";
import { BandejaConfirmacionesExperiencias } from "@/components/empresa/BandejaConfirmacionesExperiencias";

export const metadata: Metadata = {
    title: "Validación de Experiencias | Joby UTCH",
    description: "Revisión y acreditación oficial de prácticas y estadías profesionales desempeñadas por estudiantes de la UT Chetumal.",
};

export const dynamic = "force-dynamic";

export default async function EmpresaExperienciasPage() {
    const usuario = await getUsuarioAutenticado();

    if (!usuario) {
        redirect("/login");
    }

    if (!usuario.empresa || usuario.empresa.estatus_verificacion !== "APROBADA") {
        redirect("/empresa/inicio");
    }

    const { pendientes, confirmadas, historial } = await obtenerSolicitudesValidacionEmpresaAction();

    return (
        <div className="py-6 px-4 max-w-7xl mx-auto">
            <BandejaConfirmacionesExperiencias
                pendientesIniciales={pendientes as any}
                confirmadasIniciales={confirmadas as any}
                historialInicial={historial as any}
            />
        </div>
    );
}
