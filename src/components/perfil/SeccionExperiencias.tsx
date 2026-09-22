"use client";

import React, { useState, useTransition } from "react";
import {
    Briefcase,
    Building2,
    Calendar,
    Award,
    ShieldCheck,
    GraduationCap,
    CheckCircle2,
    Clock,
    Share2,
    Trash2,
    Edit3,
    Plus,
    Send,
    AlertCircle,
    Check,
    Loader2,
    EyeOff,
    FileText
} from "lucide-react";
import { ModalExperiencia } from "./ModalExperiencia";
import { eliminarExperienciaAction } from "@/actions/experiencias/gestion";
import { solicitarConfirmacionEmpresaAction } from "@/actions/experiencias/confirmacion";
import { publicarTarjetaLogroAction, retirarTarjetaLogroAction } from "@/actions/experiencias/publicacion";
import ModalCrearTestimonio from "@/components/empresa/ModalCrearTestimonio";

interface EmpresaMin {
    id: number;
    nombre_comercial: string;
    logo_url?: string | null;
    estatus_verificacion?: string;
}

interface ConfirmacionItem {
    id: number;
    resultado: string;
    motivo?: string | null;
    versionConfirmada: number;
    createdAt: Date | string;
}

interface ExperienciaItem {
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
    compartidaEnMuro: boolean;
    empresaId?: number | null;
    empresaNombreExterno?: string | null;
    empresa?: EmpresaMin | null;
    confirmaciones: ConfirmacionItem[];
}

interface SeccionExperienciasProps {
    experienciasIniciales: ExperienciaItem[];
    empresasDisponibles: EmpresaMin[];
}

export function SeccionExperiencias({
    experienciasIniciales,
    empresasDisponibles
}: SeccionExperienciasProps) {
    const [experiencias, setExperiencias] = useState<ExperienciaItem[]>(experienciasIniciales);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [experienciaAEditar, setExperienciaAEditar] = useState<ExperienciaItem | null>(null);
    const [experienciaParaTestimonio, setExperienciaParaTestimonio] = useState<ExperienciaItem | null>(null);

    const [isPending, startTransition] = useTransition();
    const [accionCargandoId, setAccionCargandoId] = useState<number | null>(null);
    const [feedback, setFeedback] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);

    const mostrarFeedback = (tipo: "success" | "error", texto: string) => {
        setFeedback({ tipo, texto });
        setTimeout(() => setFeedback(null), 5000);
    };

    // 1. Solicitar confirmación a la empresa
    const handleSolicitarConfirmacion = (expId: number) => {
        setAccionCargandoId(expId);
        startTransition(async () => {
            try {
                const res = await solicitarConfirmacionEmpresaAction({ experienciaId: expId });
                if (res.success) {
                    setExperiencias(prev =>
                        prev.map(e => (e.id === expId ? { ...e, estatusConfirmacion: "SOLICITADA_EMPRESA" } : e))
                    );
                    mostrarFeedback("success", res.mensaje || "Solicitud de confirmación enviada a la empresa.");
                } else {
                    mostrarFeedback("error", res.error || "No se pudo enviar la solicitud.");
                }
            } finally {
                setAccionCargandoId(null);
            }
        });
    };

    // 2. Compartir en el muro
    const handleCompartirEnMuro = (expId: number) => {
        setAccionCargandoId(expId);
        startTransition(async () => {
            try {
                const res = await publicarTarjetaLogroAction({ experienciaId: expId });
                if (res.success) {
                    setExperiencias(prev =>
                        prev.map(e => (e.id === expId ? { ...e, compartidaEnMuro: true } : e))
                    );
                    mostrarFeedback("success", "¡Logro compartido con éxito en el muro de comunidad!");
                } else {
                    mostrarFeedback("error", res.error || "No se pudo compartir en el muro.");
                }
            } finally {
                setAccionCargandoId(null);
            }
        });
    };

    // 3. Retirar del muro
    const handleRetirarDelMuro = (expId: number) => {
        setAccionCargandoId(expId);
        startTransition(async () => {
            try {
                const res = await retirarTarjetaLogroAction({ experienciaId: expId });
                if (res.success) {
                    setExperiencias(prev =>
                        prev.map(e => (e.id === expId ? { ...e, compartidaEnMuro: false } : e))
                    );
                    mostrarFeedback("success", "Tarjeta retirada del muro.");
                } else {
                    mostrarFeedback("error", res.error || "Error al retirar del muro.");
                }
            } finally {
                setAccionCargandoId(null);
            }
        });
    };

    // 4. Eliminar experiencia
    const handleEliminar = (expId: number) => {
        if (!confirm("¿Seguro que deseas eliminar esta experiencia de tu perfil?")) return;
        setAccionCargandoId(expId);
        startTransition(async () => {
            try {
                const res = await eliminarExperienciaAction({ experienciaId: expId });
                if (res.success) {
                    setExperiencias(prev => prev.filter(e => e.id !== expId));
                    mostrarFeedback("success", "Experiencia eliminada.");
                } else {
                    mostrarFeedback("error", res.error || "Error al eliminar.");
                }
            } finally {
                setAccionCargandoId(null);
            }
        });
    };

    return (
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 p-6 sm:p-8 shadow-xs space-y-6">
            {/* Cabecera de Sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 dark:border-stone-800 pb-4">
                <div>
                    <h2 className="text-lg font-extrabold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                        <Award className="w-5 h-5 text-teal-600" />
                        Experiencias y Prácticas Acreditadas
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Registra tus estadías, servicio social y proyectos. Puedes solicitar validación empresarial y compartir tus logros.
                    </p>
                </div>

                <button
                    onClick={() => {
                        setExperienciaAEditar(null);
                        setModalAbierto(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-teal-700/20 shrink-0"
                >
                    <Plus className="w-4 h-4" />
                    <span>Agregar Experiencia</span>
                </button>
            </div>

            {/* Feedback alert */}
            {feedback && (
                <div
                    className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between shadow-sm animate-fadeIn ${
                        feedback.tipo === "success"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-red-50 text-red-800 border-red-200"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {feedback.tipo === "success" ? (
                            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                        )}
                        <span>{feedback.texto}</span>
                    </div>
                    <button onClick={() => setFeedback(null)} className="text-stone-400 hover:text-stone-600 text-xs">
                        Cerrar
                    </button>
                </div>
            )}

            {/* Lista de Experiencias */}
            {experiencias.length === 0 ? (
                <div className="text-center py-10 px-4 bg-stone-50/60 dark:bg-stone-950/40 rounded-2xl border border-dashed border-stone-200 dark:border-stone-800 space-y-2">
                    <Briefcase className="w-10 h-10 text-stone-300 mx-auto" />
                    <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">
                        No has registrado experiencias profesionales aún
                    </h4>
                    <p className="text-xs text-stone-400 max-w-sm mx-auto">
                        Añade tus prácticas profesionales, servicio social o proyectos destacados para fortalecer tu perfil y solicitar acreditaciones oficiales.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {experiencias.map(exp => {
                        const nombreEmpresa = exp.empresa?.nombre_comercial || exp.empresaNombreExterno || "Empresa";
                        const fInicio = new Date(exp.fechaInicio).toLocaleDateString([], { month: "short", year: "numeric" });
                        const fFin = exp.esActual
                            ? "Presente"
                            : (exp.fechaFin ? new Date(exp.fechaFin).toLocaleDateString([], { month: "short", year: "numeric" }) : "");
                        const esCargando = accionCargandoId === exp.id && isPending;

                        return (
                            <div
                                key={exp.id}
                                className="p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-teal-200 transition-all space-y-4"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="flex items-start gap-3.5">
                                        <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-100 dark:border-teal-900 flex items-center justify-center shrink-0 overflow-hidden">
                                            {exp.empresa?.logo_url ? (
                                                <img
                                                    src={exp.empresa.logo_url}
                                                    alt={nombreEmpresa}
                                                    className="w-full h-full object-contain p-1"
                                                />
                                            ) : (
                                                <Building2 className="w-6 h-6 text-teal-600" />
                                            )}
                                        </div>

                                        <div className="min-w-0">
                                            <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
                                                {exp.puestoFuncion}
                                            </h3>
                                            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                                                {nombreEmpresa}
                                            </p>
                                            <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                                                <Calendar className="w-3 h-3" />
                                                <span>{fInicio} - {fFin}</span>
                                                <span className="text-stone-300">•</span>
                                                <span>Versión {exp.version}</span>
                                            </p>
                                        </div>
                                    </div>

                                    {/* Insignia / Estado */}
                                    <div className="shrink-0">
                                        {exp.estatusConfirmacion === "CONFIRMADA_EMPRESA" && (
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs">
                                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                                Participación confirmada por la empresa
                                            </span>
                                        )}

                                        {exp.estatusConfirmacion === "CONFIRMADA_INSTITUCION" && (
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 shadow-2xs">
                                                <GraduationCap className="w-4 h-4 text-indigo-600" />
                                                Práctica validada por la institución
                                            </span>
                                        )}

                                        {exp.estatusConfirmacion === "SOLICITADA_EMPRESA" && (
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                                <Clock className="w-3.5 h-3.5 text-blue-600" />
                                                Validación pendiente por la empresa
                                            </span>
                                        )}

                                        {exp.estatusConfirmacion === "CORRECCION_SOLICITADA" && (
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                                                Corrección solicitada
                                            </span>
                                        )}

                                        {exp.estatusConfirmacion === "DECLARADA" && (
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-stone-500" />
                                                Declarada por el estudiante
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Aportación concreta */}
                                {exp.aportacionLogro && (
                                    <div className="bg-stone-50 dark:bg-stone-950 p-3 rounded-xl border border-stone-100 dark:border-stone-800 text-xs text-stone-700 dark:text-stone-300">
                                        <strong className="text-teal-700 dark:text-teal-400 block mb-0.5">Aportación clave:</strong>
                                        "{exp.aportacionLogro}"
                                    </div>
                                )}

                                {/* Motivo de corrección o rechazo si existe */}
                                {exp.confirmaciones && exp.confirmaciones.length > 0 && exp.confirmaciones[0].motivo && (
                                    <div className="bg-amber-50/80 p-3 rounded-xl border border-amber-200 text-xs text-amber-900">
                                        <strong>Nota de la empresa / institución:</strong> {exp.confirmaciones[0].motivo}
                                    </div>
                                )}

                                {/* Habilidades */}
                                {exp.habilidades && exp.habilidades.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {exp.habilidades.map((h, i) => (
                                            <span
                                                key={i}
                                                className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                                            >
                                                {h}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {/* Botonera de Acciones */}
                                <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {/* Botón Solicitar Validación a Empresa */}
                                        {exp.empresaId && (exp.estatusConfirmacion === "DECLARADA" || exp.estatusConfirmacion === "CORRECCION_SOLICITADA") && (
                                            <button
                                                onClick={() => handleSolicitarConfirmacion(exp.id)}
                                                disabled={esCargando}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs rounded-xl transition-colors border border-teal-200/80"
                                            >
                                                {esCargando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-teal-600" />}
                                                <span>Solicitar Confirmación a Empresa</span>
                                            </button>
                                        )}

                                        {/* Botón Compartir / Retirar en Muro */}
                                        {exp.compartidaEnMuro ? (
                                            <button
                                                onClick={() => handleRetirarDelMuro(exp.id)}
                                                disabled={esCargando}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-colors"
                                            >
                                                <EyeOff className="w-3.5 h-3.5 text-stone-500" />
                                                <span>Retirar del Muro</span>
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleCompartirEnMuro(exp.id)}
                                                disabled={esCargando}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl transition-colors border border-emerald-200"
                                            >
                                                <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                                                <span>Compartir en Muro</span>
                                            </button>
                                        )}

                                        {/* Botón Evaluar Empresa si está confirmada */}
                                        {(exp.estatusConfirmacion === "CONFIRMADA_EMPRESA" || exp.estatusConfirmacion === "CONFIRMADA_INSTITUCION") && exp.empresaId && (
                                            <button
                                                onClick={() => setExperienciaParaTestimonio(exp)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs rounded-xl transition-colors border border-amber-200"
                                            >
                                                <span>Evaluar Empresa</span>
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <button
                                            onClick={() => {
                                                setExperienciaAEditar(exp);
                                                setModalAbierto(true);
                                            }}
                                            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                                            title="Editar experiencia"
                                        >
                                            <Edit3 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleEliminar(exp.id)}
                                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Eliminar experiencia"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal de Registro / Edición */}
            <ModalExperiencia
                isOpen={modalAbierto}
                onClose={() => {
                    setModalAbierto(false);
                    setExperienciaAEditar(null);
                }}
                onGuardadoExitoso={() => {
                    window.location.reload();
                }}
                experienciaAEditar={experienciaAEditar}
                empresasDisponibles={empresasDisponibles}
            />

            {/* Modal de Testimonio Estructurado (Fase 5) */}
            {experienciaParaTestimonio && (
                <ModalCrearTestimonio
                    experiencia={experienciaParaTestimonio}
                    empresaNombre={experienciaParaTestimonio.empresa?.nombre_comercial || "la empresa"}
                    onClose={() => setExperienciaParaTestimonio(null)}
                    onSuccess={() => {
                        setExperienciaParaTestimonio(null);
                        mostrarFeedback("success", "¡Testimonio publicado con éxito!");
                    }}
                />
            )}
        </div>
    );
}
