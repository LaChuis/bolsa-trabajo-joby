import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { decodeId } from "@/lib/utils/hash";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Calendar } from "lucide-react";
import Link from "next/link";
import TablaCandidatosClient from "@/components/empresa/TablaCandidatosClient";

export default async function CandidatosVacantePage({ params }: { params: Promise<{ vacanteHashId: string }> }) {
    const { vacanteHashId } = await params;
    const vacanteId = decodeId(vacanteHashId);
    
    if (!vacanteId) notFound();

    const session = await getSession();
    if (!session) redirect("/login");

    // Verificar que la vacante pertenezca a la empresa logueada
    const vacante = await prisma.vacante.findUnique({
        where: { id: vacanteId },
        include: {
            empresa: true,
            postulaciones: {
                include: {
                    estudiante: true
                },
                orderBy: { createdAt: "desc" }
            }
        }
    });

    if (!vacante || vacante.empresa.usuarioId !== session.userId) {
        notFound();
    }

    // Regla D01 y D04: Ocultar candidaturas que aún están en periodo de gracia de 5 min o canceladas
    const ahora = Date.now();
    const postulacionesVisibles = vacante.postulaciones.filter((p) => {
        if (p.estatus === "CANCELADA") return false;
        const editableHasta = (p as any).editableHasta
            ? new Date((p as any).editableHasta).getTime()
            : new Date(p.createdAt).getTime() + 5 * 60 * 1000;
        return ahora >= editableHasta;
    });

    return (
        <div className="max-w-7xl mx-auto px-6 py-12">
            <Link 
                href="/empresa/vacantes" 
                className="inline-flex items-center gap-2 text-gray-400 hover:text-teal-600 font-bold mb-8 transition-colors group"
            >
                <div className="p-2 bg-gray-50 rounded-xl group-hover:bg-teal-50 transition-colors">
                    <ChevronLeft className="w-4 h-4" />
                </div>
                Volver a mis vacantes
            </Link>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
                <div>
                    <div className="flex items-center gap-3 mb-3">
                        <span className="px-3 py-1 bg-teal-50 text-teal-700 text-[10px] font-black uppercase tracking-widest rounded-lg border border-teal-100">
                            {postulacionesVisibles.length} Candidatos Recibidos
                        </span>
                        <span className="text-xs font-bold text-gray-400 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            Publicado el {new Date(vacante.createdAt).toLocaleDateString()}
                        </span>
                    </div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight leading-none">
                        Candidatos para: <span className="text-teal-600">{vacante.titulo}</span>
                    </h1>
                </div>
            </div>

            <TablaCandidatosClient
                candidatos={postulacionesVisibles as any}
                vacanteId={vacante.id}
                vacanteTitulo={vacante.titulo}
            />
        </div>
    );
}
