import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerConexionesAction, obtenerSugerenciasConexionesAction } from "@/actions/comunidad/conexiones";
import { RedEstudiantilClient } from "@/components/comunidad/RedEstudiantilClient";

export const metadata: Metadata = {
    title: "Mi Red Académica | Joby UTCH",
    description: "Conecta con compañeros de tu carrera en la Universidad Tecnológica de Chetumal.",
};

export const dynamic = "force-dynamic";

export default async function RedEstudiantilPage() {
    const usuario = await getUsuarioAutenticado({ incluirDetalles: false });

    if (!usuario) {
        redirect("/login");
    }

    if (!usuario.estudiante) {
        redirect("/comunidad");
    }

    const [{ conexiones, recibidas, enviadas }, sugerencias] = await Promise.all([
        obtenerConexionesAction(),
        obtenerSugerenciasConexionesAction()
    ]);

    return (
        <div className="py-6 px-4 max-w-7xl mx-auto">
            <RedEstudiantilClient
                conexionesIniciales={conexiones}
                solicitudesRecibidasIniciales={recibidas as any}
                solicitudesEnviadasIniciales={enviadas as any}
                sugerenciasIniciales={sugerencias as any}
            />
        </div>
    );
}
