import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { EstatusEmpresa } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { esCandidaturaVisibleParaEmpresa } from "@/lib/reglasPostulacion";
import { decodeId } from "@/lib/utils/hash";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Calendar } from "lucide-react";
import Link from "next/link";
import TablaCandidatosClient from "@/components/empresa/TablaCandidatosClient";
import { formatearInstante } from "@/lib/fechasChetumal";

export default async function CandidatosVacantePage({ params }: { params: Promise<{ vacanteHashId: string }> }) {
    const { vacanteHashId } = await params;
    const vacanteId = decodeId(vacanteHashId);
    
    if (!vacanteId) notFound();

    const usuario = await getUsuarioAutenticado({ rolesPermitidos: ["EMPRESA"], incluirDetalles: false });
    if (!usuario) redirect("/login");
    if (!usuario.empresa || usuario.empresa.usuarioId !== usuario.id) notFound();

    // Verificar que la vacante pertenezca a la empresa logueada.
    // Solo se seleccionan los campos que la tabla necesita (sin perfiles completos).
    const vacante = await prisma.vacante.findUnique({
        where: { id: vacanteId },
        select: {
            id: true,
            titulo: true,
            createdAt: true,
            empresaId: true,
            procesoConcluidoAt: true,
            empresa: { select: { usuarioId: true } },
            postulaciones: {
                select: {
                    id: true,
                    estatus: true,
                    version: true,
                    createdAt: true,
                    editableHasta: true,
                    primeraVistaAt: true,
                    cv_url_snapshot: true,
                    perfil_snapshot: true,
                    estudiante: {
                        select: { id: true, nombre: true, apellidoPaterno: true, matricula: true },
                    },
                },
                orderBy: { createdAt: "desc" }
            }
        }
    });

    if (!vacante || vacante.empresaId !== usuario.empresa.id || vacante.empresa.usuarioId !== usuario.id) {
        notFound();
    }

    // Regla D01 y D04: Ocultar candidaturas que aún están en periodo de gracia de 5 min o canceladas
    const postulacionesVisibles = vacante.postulaciones.filter((postulacion) =>
        esCandidaturaVisibleParaEmpresa(postulacion)
    );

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
                            Publicado el {formatearInstante(vacante.createdAt, "numerica")}
                        </span>
                    </div>
                    <h1 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight leading-none">
                        Candidatos para: <span className="text-teal-600">{vacante.titulo}</span>
                    </h1>
                </div>
            </div>

            <TablaCandidatosClient
                candidatos={postulacionesVisibles}
                puedeDecidir={usuario.empresa.estatus_verificacion === EstatusEmpresa.APROBADA && !vacante.procesoConcluidoAt}
            />
        </div>
    );
}
