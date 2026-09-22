"use client";

import { useState } from "react";
import { Settings, CheckCircle2, Clock, XCircle, MessageSquare } from "lucide-react";
import ModalCambiarEstatusCandidato from "./ModalCambiarEstatusCandidato";
import { ModalInvitarConversar } from "@/components/chat/ModalInvitarConversar";
import { useRouter } from "next/navigation";
import { EstatusPostulacion } from "@prisma/client";
import { cn } from "@/lib/utils";

interface ExpedienteDecisionBarProps {
    postulacionId: number;
    nombreCandidato: string;
    estatusActual: EstatusPostulacion;
    versionActual: number;
}

export default function ExpedienteDecisionBar({
    postulacionId,
    nombreCandidato,
    estatusActual,
    versionActual,
}: ExpedienteDecisionBarProps) {
    const router = useRouter();
    const [showModal, setShowModal] = useState(false);
    const [showModalChat, setShowModalChat] = useState(false);

    const esFinal = estatusActual === EstatusPostulacion.ACEPTADA || estatusActual === EstatusPostulacion.RECHAZADA;

    return (
        <>
            <div className="bg-white rounded-[24px] p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Estado de la Candidatura</p>
                    <div className="flex items-center gap-2 mt-1">
                        <span className={cn(
                            "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
                            estatusActual === EstatusPostulacion.ENVIADA && "bg-blue-50 text-blue-700 border-blue-200",
                            estatusActual === EstatusPostulacion.VISTA && "bg-amber-50 text-amber-700 border-amber-200",
                            estatusActual === EstatusPostulacion.EN_REVISION && "bg-indigo-50 text-indigo-700 border-indigo-200",
                            estatusActual === EstatusPostulacion.ACEPTADA && "bg-emerald-50 text-emerald-700 border-emerald-200",
                            estatusActual === EstatusPostulacion.RECHAZADA && "bg-slate-100 text-slate-500 border-slate-200"
                        )}>
                            {estatusActual === EstatusPostulacion.ACEPTADA ? "SELECCIONADO" : estatusActual}
                        </span>
                        {esFinal && (
                            <span className="text-xs text-slate-400 font-semibold">(Resolución final)</span>
                        )}
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                    <button
                        onClick={() => setShowModalChat(true)}
                        className="w-full sm:w-auto px-5 py-3 bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
                    >
                        <MessageSquare className="w-4 h-4 text-violet-600" />
                        <span>Invitar a Conversar</span>
                    </button>

                    {!esFinal && (
                        <button
                            onClick={() => setShowModal(true)}
                            className="w-full sm:w-auto px-6 py-3 bg-slate-900 hover:bg-teal-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                        >
                            <Settings className="w-4 h-4" />
                            <span>Calificar / Decidir Candidato</span>
                        </button>
                    )}
                </div>
            </div>

            {showModal && (
                <ModalCambiarEstatusCandidato
                    postulacionId={postulacionId}
                    nombreCandidato={nombreCandidato}
                    estatusActual={estatusActual}
                    versionActual={versionActual}
                    onClose={() => setShowModal(false)}
                    onSuccess={() => router.refresh()}
                />
            )}

            <ModalInvitarConversar
                isOpen={showModalChat}
                onClose={() => setShowModalChat(false)}
                candidatoNombre={nombreCandidato}
                postulacionId={postulacionId}
                contexto="POSTULACION"
            />
        </>
    );
}
