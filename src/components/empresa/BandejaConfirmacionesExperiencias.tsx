"use client";

import React, { useState, useTransition } from "react";
import {
    Award,
    ShieldCheck,
    Check,
    X,
    Clock,
    User,
    Calendar,
    Sparkles,
    AlertCircle,
    Loader2,
    FileText,
    ExternalLink,
    GraduationCap,
    HelpCircle
} from "lucide-react";
import { responderConfirmacionEmpresaAction } from "@/actions/experiencias/confirmacion";

interface SolicitudExperienciaItem {
    id: number;
    puestoFuncion: string;
    tipo: string;
    fechaInicio: Date | string;
    fechaFin?: Date | string | null;
    esActual: boolean;
    actividades?: string | null;
    aportacionLogro?: string | null;
    habilidades: string[];
    version: number;
    estatusConfirmacion: string;
    archivoEvidenciaUrl?: string | null;
    estudiante: {
        id: number;
        nombre: string;
        apellidoPaterno: string;
        apellidoMaterno?: string | null;
        matricula: string;
        foto_perfil_url?: string | null;
        carrera?: { nombre: string } | null;
    };
    confirmaciones: {
        id: number;
        resultado: string;
        motivo?: string | null;
        versionConfirmada: number;
        createdAt: Date | string;
    }[];
}

interface BandejaConfirmacionesExperienciasProps {
    pendientesIniciales: SolicitudExperienciaItem[];
    confirmadasIniciales: SolicitudExperienciaItem[];
    historialInicial: SolicitudExperienciaItem[];
}

export function BandejaConfirmacionesExperiencias({
    pendientesIniciales,
    confirmadasIniciales,
    historialInicial
}: BandejaConfirmacionesExperienciasProps) {
    const [tab, setTab] = useState<"pendientes" | "historial">("pendientes");
    const [pendientes, setPendientes] = useState<SolicitudExperienciaItem[]>(pendientesIniciales);
    const [historial, setHistorial] = useState<SolicitudExperienciaItem[]>(historialInicial);

    const [isPending, startTransition] = useTransition();
    const [procesandoId, setProcesandoId] = useState<number | null>(null);
    const [feedback, setFeedback] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);

    // Modal para solicitar corrección o rechazar
    const [modalMotivo, setModalMotivo] = useState<{
        open: boolean;
        experienciaId: number;
        decision: "SOLICITAR_CORRECCION" | "RECHAZAR";
        nombreEstudiante: string;
    } | null>(null);
    const [motivoTexto, setMotivoTexto] = useState("");

    const mostrarFeedback = (tipo: "success" | "error", texto: string) => {
        setFeedback({ tipo, texto });
        setTimeout(() => setFeedback(null), 5000);
    };

    const handleConfirmar = (experienciaId: number) => {
        setProcesandoId(experienciaId);
        startTransition(async () => {
            try {
                const res = await responderConfirmacionEmpresaAction({
                    experienciaId,
                    decision: "CONFIRMAR"
                });

                if (res.success) {
                    const confirmada = pendientes.find(p => p.id === experienciaId);
                    setPendientes(prev => prev.filter(p => p.id !== experienciaId));
                    if (confirmada) {
                        setHistorial(prev => [
                            { ...confirmada, estatusConfirmacion: "CONFIRMADA_EMPRESA" },
                            ...prev
                        ]);
                    }
                    mostrarFeedback("success", res.mensaje || "Experiencia confirmada.");
                } else {
                    mostrarFeedback("error", res.error || "No se pudo confirmar la experiencia.");
                }
            } finally {
                setProcesandoId(null);
            }
        });
    };

    const handleEnviarRespuestaConMotivo = async () => {
        if (!modalMotivo) return;
        if (motivoTexto.trim().length < 5) {
            alert("Debe escribir una explicación de al menos 5 caracteres.");
            return;
        }

        const { experienciaId, decision } = modalMotivo;
        setProcesandoId(experienciaId);

        try {
            const res = await responderConfirmacionEmpresaAction({
                experienciaId,
                decision,
                motivo: motivoTexto
            });

            if (res.success) {
                const item = pendientes.find(p => p.id === experienciaId);
                setPendientes(prev => prev.filter(p => p.id !== experienciaId));
                if (item) {
                    const nuevoEstatus = decision === "SOLICITAR_CORRECCION" ? "CORRECCION_SOLICITADA" : "RECHAZADA_EMPRESA";
                    setHistorial(prev => [
                        { ...item, estatusConfirmacion: nuevoEstatus },
                        ...prev
                    ]);
                }
                mostrarFeedback("success", res.mensaje || "Respuesta enviada.");
                setModalMotivo(null);
                setMotivoTexto("");
            } else {
                mostrarFeedback("error", res.error || "Error al registrar la respuesta.");
            }
        } finally {
            setProcesandoId(null);
        }
    };

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            {/* Cabecera Principal */}
            <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-emerald-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10 space-y-2">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-200 bg-white/10 px-3 py-1 rounded-full">
                        <Award className="w-4 h-4 text-teal-300" />
                        <span>Gestión de Acreditaciones Empresariales</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                        Validación de Prácticas y Estadías
                    </h1>
                    <p className="text-xs sm:text-sm text-teal-100/90 max-w-2xl leading-relaxed">
                        Revisa las experiencias profesionales que los estudiantes de la UT Chetumal han registrado en tu empresa. Al confirmar, otorgas la insignia oficial verificada por Joby.
                    </p>
                </div>
            </div>

            {/* Banner de Feedback */}
            {feedback && (
                <div
                    className={`p-4 rounded-2xl border text-xs flex items-center justify-between shadow-sm animate-fadeIn ${
                        feedback.tipo === "success"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-red-50 text-red-800 border-red-200"
                    }`}
                >
                    <div className="flex items-center gap-2.5">
                        {feedback.tipo === "success" ? (
                            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                        )}
                        <span>{feedback.texto}</span>
                    </div>
                    <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-600">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Pestañas */}
            <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
                <button
                    onClick={() => setTab("pendientes")}
                    className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 ${
                        tab === "pendientes"
                            ? "bg-teal-700 text-white shadow-md shadow-teal-700/20"
                            : "text-gray-600 hover:bg-gray-100"
                    }`}
                >
                    <Clock className="w-4 h-4" />
                    Pendientes de Validación
                    {pendientes.length > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold animate-pulse">
                            {pendientes.length}
                        </span>
                    )}
                </button>

                <button
                    onClick={() => setTab("historial")}
                    className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 ${
                        tab === "historial"
                            ? "bg-teal-700 text-white shadow-md shadow-teal-700/20"
                            : "text-gray-600 hover:bg-gray-100"
                    }`}
                >
                    <ShieldCheck className="w-4 h-4" />
                    Historial de Validaciones
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 font-bold">
                        {historial.length}
                    </span>
                </button>
            </div>

            {/* TAB: PENDIENTES */}
            {tab === "pendientes" && (
                <div className="space-y-4">
                    {pendientes.length === 0 ? (
                        <div className="bg-white rounded-3xl p-12 border border-gray-200/80 text-center space-y-3">
                            <div className="w-14 h-14 bg-teal-50 text-teal-700 rounded-3xl flex items-center justify-center mx-auto">
                                <Check className="w-7 h-7" />
                            </div>
                            <h3 className="text-sm font-bold text-gray-900">
                                Todas las solicitudes han sido atendidas
                            </h3>
                            <p className="text-xs text-gray-500 max-w-sm mx-auto">
                                No tienes solicitudes de confirmación de prácticas pendientes de revisión por el momento.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {pendientes.map(exp => {
                                const est = exp.estudiante;
                                const nombre = `${est.nombre} ${est.apellidoPaterno} ${est.apellidoMaterno || ""}`.trim();
                                const fInicio = new Date(exp.fechaInicio).toLocaleDateString([], { month: "short", year: "numeric" });
                                const fFin = exp.esActual
                                    ? "Presente"
                                    : (exp.fechaFin ? new Date(exp.fechaFin).toLocaleDateString([], { month: "short", year: "numeric" }) : "");
                                const esProcesando = procesandoId === exp.id;

                                return (
                                    <div
                                        key={exp.id}
                                        className="bg-white rounded-2xl p-6 border border-teal-100 shadow-sm space-y-4 hover:border-teal-300 transition-all"
                                    >
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                            <div className="flex items-start gap-3.5">
                                                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-800 font-extrabold flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                                                    {est.foto_perfil_url ? (
                                                        <img src={est.foto_perfil_url} alt={nombre} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span>{nombre[0] || "E"}</span>
                                                    )}
                                                </div>

                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-bold text-gray-900">{nombre}</h3>
                                                    <p className="text-xs text-teal-700 font-medium flex items-center gap-1 mt-0.5">
                                                        <GraduationCap className="w-3.5 h-3.5" />
                                                        {est.carrera?.nombre || "UT Chetumal"}
                                                    </p>
                                                    <span className="text-[11px] text-gray-400">
                                                        Matrícula: {est.matricula}
                                                    </span>
                                                </div>
                                            </div>

                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                                Pendiente de tu confirmación
                                            </span>
                                        </div>

                                        {/* Hechos declarados para comprobación */}
                                        <div className="bg-gray-50/80 rounded-2xl p-4 border border-gray-100 space-y-2.5 text-xs text-gray-700">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <div>
                                                    <strong className="text-gray-900 block">Puesto o Función:</strong>
                                                    <span>{exp.puestoFuncion}</span>
                                                </div>
                                                <div>
                                                    <strong className="text-gray-900 block">Periodo Desempeñado:</strong>
                                                    <span>{fInicio} - {fFin}</span>
                                                </div>
                                            </div>

                                            {exp.actividades && (
                                                <div>
                                                    <strong className="text-gray-900 block">Actividades:</strong>
                                                    <p className="text-gray-600 whitespace-pre-line">{exp.actividades}</p>
                                                </div>
                                            )}

                                            {exp.aportacionLogro && (
                                                <div className="p-3 bg-white rounded-xl border border-teal-100">
                                                    <strong className="text-teal-800 flex items-center gap-1 mb-1">
                                                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                                        Aportación o Logro Concreto Declarado:
                                                    </strong>
                                                    <p className="italic text-gray-700">"{exp.aportacionLogro}"</p>
                                                </div>
                                            )}

                                            {exp.habilidades && exp.habilidades.length > 0 && (
                                                <div className="flex flex-wrap gap-1 pt-1">
                                                    {exp.habilidades.map((h, i) => (
                                                        <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-white border border-gray-200 text-gray-600">
                                                            {h}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {exp.archivoEvidenciaUrl && (
                                                <div className="pt-2 border-t border-gray-200/60">
                                                    <a
                                                        href={exp.archivoEvidenciaUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-bold hover:underline"
                                                    >
                                                        <FileText className="w-3.5 h-3.5" />
                                                        Ver comprobante / evidencia adjunta
                                                        <ExternalLink className="w-3 h-3" />
                                                    </a>
                                                </div>
                                            )}
                                        </div>

                                        {/* Botonera de Decisión */}
                                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                                            <button
                                                onClick={() =>
                                                    setModalMotivo({
                                                        open: true,
                                                        experienciaId: exp.id,
                                                        decision: "RECHAZAR",
                                                        nombreEstudiante: nombre
                                                    })
                                                }
                                                disabled={esProcesando}
                                                className="px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors disabled:opacity-60"
                                            >
                                                Rechazar
                                            </button>

                                            <button
                                                onClick={() =>
                                                    setModalMotivo({
                                                        open: true,
                                                        experienciaId: exp.id,
                                                        decision: "SOLICITAR_CORRECCION",
                                                        nombreEstudiante: nombre
                                                    })
                                                }
                                                disabled={esProcesando}
                                                className="px-3.5 py-2 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-xl transition-colors border border-amber-200/60 disabled:opacity-60"
                                            >
                                                Solicitar Ajuste
                                            </button>

                                            <button
                                                onClick={() => handleConfirmar(exp.id)}
                                                disabled={esProcesando}
                                                className="px-5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl flex items-center gap-1.5 shadow-md shadow-teal-700/20 transition-all disabled:opacity-60"
                                            >
                                                {esProcesando ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <ShieldCheck className="w-4 h-4" />
                                                )}
                                                <span>Confirmar Participación</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: HISTORIAL */}
            {tab === "historial" && (
                <div className="space-y-4">
                    {historial.length === 0 ? (
                        <div className="bg-white rounded-3xl p-12 border border-gray-200/80 text-center text-xs text-gray-400">
                            Aún no se han emitido resoluciones de experiencias para tu empresa.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {historial.map(exp => {
                                const est = exp.estudiante;
                                const nombre = `${est.nombre} ${est.apellidoPaterno}`.trim();
                                const fInicio = new Date(exp.fechaInicio).toLocaleDateString([], { month: "short", year: "numeric" });
                                const fFin = exp.esActual ? "Presente" : (exp.fechaFin ? new Date(exp.fechaFin).toLocaleDateString([], { month: "short", year: "numeric" }) : "");

                                return (
                                    <div key={exp.id} className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h4 className="text-xs font-bold text-gray-900">{nombre}</h4>
                                                <p className="text-[11px] font-semibold text-teal-700">{exp.puestoFuncion}</p>
                                                <span className="text-[10px] text-gray-400">{fInicio} - {fFin}</span>
                                            </div>

                                            {exp.estatusConfirmacion === "CONFIRMADA_EMPRESA" && (
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                                    Confirmada
                                                </span>
                                            )}

                                            {exp.estatusConfirmacion === "CORRECCION_SOLICITADA" && (
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                                    Ajuste Solicitado
                                                </span>
                                            )}

                                            {exp.estatusConfirmacion === "RECHAZADA_EMPRESA" && (
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                                                    Rechazada
                                                </span>
                                            )}
                                        </div>

                                        {exp.confirmaciones && exp.confirmaciones.length > 0 && exp.confirmaciones[0].motivo && (
                                            <p className="text-[11px] text-gray-600 bg-gray-50 p-2 rounded-xl italic">
                                                "{exp.confirmaciones[0].motivo}"
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* MODAL: MOTIVO DE CORRECCIÓN O RECHAZO */}
            {modalMotivo && modalMotivo.open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-amber-600" />
                                {modalMotivo.decision === "SOLICITAR_CORRECCION" ? "Solicitar Ajuste a Estudiante" : "Rechazar Confirmación"}
                            </h3>
                            <button onClick={() => setModalMotivo(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-gray-600 leading-relaxed">
                            Indica a <strong>{modalMotivo.nombreEstudiante}</strong> el motivo o las fechas/funciones que requieren ajuste:
                        </p>

                        <textarea
                            value={motivoTexto}
                            onChange={e => setMotivoTexto(e.target.value)}
                            rows={4}
                            placeholder="Ej: El periodo de estadía concluyó en julio y no en agosto, o la función desempeñada fue asistente de..."
                            className="w-full text-xs p-3 rounded-2xl border border-gray-200 outline-none focus:border-teal-500 resize-none"
                        />

                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                onClick={() => setModalMotivo(null)}
                                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleEnviarRespuestaConMotivo}
                                disabled={motivoTexto.trim().length < 5}
                                className="px-5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-sm transition-all disabled:opacity-50"
                            >
                                Enviar Respuesta
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
