import { Metadata } from "next";
import { obtenerDetalleFeriaAction } from "@/actions/ferias/gestion";
import FeriaDetalleClient from "@/components/ferias/FeriaDetalleClient";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
    title: "Detalle de Feria Universitaria | Joby UTCH",
    description: "Stands virtuales de empresas, vacantes y presentaciones de la feria institucional.",
};

export const dynamic = "force-dynamic";

interface Props {
    params: Promise<{ id: string }>;
}

export default async function FeriaDetallePage({ params }: Props) {
    const { id } = await params;
    const feriaId = parseInt(id, 10);

    if (isNaN(feriaId)) {
        notFound();
    }

    const res = await obtenerDetalleFeriaAction(feriaId);

    if (!res.success || !res.feria) {
        notFound();
    }

    return (
        <div className="min-h-screen bg-stone-50 dark:bg-stone-950 py-8 px-4 sm:px-6">
            <div className="max-w-5xl mx-auto">
                <FeriaDetalleClient
                    feria={res.feria}
                    estaInscritoInicial={res.estaInscrito || false}
                    empresaParticipandoInicial={res.empresaParticipando || false}
                    esEstudiante={res.esEstudiante || false}
                    esEmpresa={res.esEmpresa || false}
                />
            </div>
        </div>
    );
}
