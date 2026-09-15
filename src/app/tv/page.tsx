import { prisma } from "@/lib/prisma";
import VacantesCarousel from "@/components/VacantesCarousel";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Joby TV | Cartelera de Vacantes",
    description: "Visualizador para Smart TV y pantallas públicas de las vacantes activas en Joby",
};

export default async function TVDisplayPage() {
    // Obtener todas las vacantes abiertas y vigentes de empresas aprobadas
    const vacantes = await prisma.vacante.findMany({
        where: {
            estatus: "ABIERTA",
            empresa: {
                estatus_verificacion: "APROBADA",
            },
            OR: [
                { fecha_limite: null },
                { fecha_limite: { gte: new Date() } },
            ],
        },
        include: {
            empresa: {
                select: {
                    id: true,
                    nombre_comercial: true,
                    logo_url: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    if (vacantes.length === 0) {
        return (
            <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center p-8 text-center text-white">
                <div className="w-16 h-16 bg-teal-500/10 border border-teal-500/20 rounded-3xl flex items-center justify-center mb-4 text-teal-400 font-black text-2xl">
                    TV
                </div>
                <h3 className="text-2xl font-black mb-2">No hay vacantes abiertas en este momento</h3>
                <p className="text-slate-400 max-w-md text-sm">
                    Las vacantes publicadas y aprobadas aparecerán automáticamente aquí en rotación continua con su respectivo código QR.
                </p>
            </div>
        );
    }

    return (
        <main className="w-screen h-screen bg-white overflow-hidden">
            <VacantesCarousel vacantes={vacantes} />
        </main>
    );
}
