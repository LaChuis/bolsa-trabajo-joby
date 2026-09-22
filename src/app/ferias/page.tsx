import { Metadata } from "next";
import { obtenerFeriasActivasAction } from "@/actions/ferias/gestion";
import FeriasListClient from "@/components/ferias/FeriasListClient";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
    title: "Ferias de Empleo y Estadías | Joby UTCH",
    description: "Eventos institucionales de vinculación laboral y reclutamiento universitario en la UT Chetumal.",
};

export const dynamic = "force-dynamic";

export default async function FeriasPage() {
    const res = await obtenerFeriasActivasAction();

    return (
        <div className="min-h-screen bg-stone-50 dark:bg-stone-950 py-8 px-4 sm:px-6">
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <Link
                        href="/comunidad"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Volver a la Comunidad</span>
                    </Link>

                    <Link
                        href="/"
                        className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
                    >
                        Portal Joby UTCH
                    </Link>
                </div>

                <FeriasListClient
                    ferias={res.ferias || []}
                    inscripcionesUsuario={res.inscripcionesUsuario || []}
                    esEstudiante={res.esEstudiante || false}
                    esEmpresa={res.esEmpresa || false}
                />
            </div>
        </div>
    );
}
