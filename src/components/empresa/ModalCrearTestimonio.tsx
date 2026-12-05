"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "@/hooks/useScrollLock";
import {
    crearTestimonioEstadiaAction,
    obtenerCatalogoFrasesAction,
    obtenerMiTestimonioParaEmpresaAction
} from "@/actions/empresas/testimonios";
import { Star, XCircle, CheckCircle2, ShieldCheck, EyeOff, Sparkles, Check } from "lucide-react";

interface Props {
    empresaId: number;
    experiencia: {
        id: number;
        puestoFuncion: string;
        tipo: string;
    };
    empresaNombre: string;
    onClose: () => void;
    onSuccess?: () => void;
}

interface FraseItem {
    id: string;
    texto: string;
    polaridad: "POSITIVA" | "NEUTRAL" | "NEGATIVA";
}

export default function ModalCrearTestimonio({
    empresaId,
    experiencia,
    empresaNombre,
    onClose,
    onSuccess
}: Props) {
    const [calidadAprendizaje, setCalidadAprendizaje] = useState(5);
    const [apoyoTutorEmpresarial, setApoyoTutorEmpresarial] = useState(5);
    const [ambienteLaboral, setAmbienteLaboral] = useState(5);
    const [cumplimientoApoyos, setCumplimientoApoyos] = useState(5);
    const [recomiendaEstadia, setRecomiendaEstadia] = useState(true);
    const [tagsSeleccionados, setTagsSeleccionados] = useState<string[]>([]);
    const [esAnonimo, setEsAnonimo] = useState(false);
    const [esEdicion, setEsEdicion] = useState(false);

    const [catalogo, setCatalogo] = useState<FraseItem[]>([]);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        setMounted(true);
    }, []);

    useScrollLock(true);

    // Cargar catálogo de frases y evaluación previa si existe (modo edición)
    useEffect(() => {
        let isMounted = true;
        async function cargarDatos() {
            try {
                const [catRes, prevRes] = await Promise.all([
                    obtenerCatalogoFrasesAction(),
                    obtenerMiTestimonioParaEmpresaAction(empresaId)
                ]);

                if (isMounted) {
                    if (catRes.success && catRes.frases) {
                        setCatalogo(catRes.frases as FraseItem[]);
                    }

                    if (prevRes.success && prevRes.testimonio) {
                        const t = prevRes.testimonio;
                        setCalidadAprendizaje(t.calidadAprendizaje);
                        setApoyoTutorEmpresarial(t.apoyoTutorEmpresarial);
                        setAmbienteLaboral(t.ambienteLaboral);
                        setCumplimientoApoyos(t.cumplimientoApoyos);
                        setRecomiendaEstadia(t.recomiendaEstadia);
                        setTagsSeleccionados(t.tagsSeleccionados || []);
                        setEsAnonimo(t.esAnonimo || false);
                        setEsEdicion(true);
                    }
                }
            } catch (e) {
                console.error("Error al cargar datos del modal:", e);
            } finally {
                if (isMounted) setCargando(false);
            }
        }
        cargarDatos();
        return () => {
            isMounted = false;
        };
    }, [empresaId]);

    // Promedio dinámico de rubros
    const promedio = Number(
        ((calidadAprendizaje + apoyoTutorEmpresarial + ambienteLaboral + cumplimientoApoyos) / 4).toFixed(1)
    );

    // Polaridad activa sugerida según las calificaciones
    const polaridadSugerida: "POSITIVA" | "NEUTRAL" | "NEGATIVA" =
        promedio >= 4.0 ? "POSITIVA" : promedio >= 2.6 ? "NEUTRAL" : "NEGATIVA";

    const [filtroPolaridad, setFiltroPolaridad] = useState<"POSITIVA" | "NEUTRAL" | "NEGATIVA" | "TODAS">("TODAS");

    // Mantener filtro sincronizado con el promedio si el usuario no lo forzó
    const polaridadEfectiva = filtroPolaridad === "TODAS" ? polaridadSugerida : filtroPolaridad;

    const frasesFiltradas = catalogo.filter((f) => {
        if (filtroPolaridad === "TODAS") {
            return f.polaridad === polaridadSugerida;
        }
        return f.polaridad === filtroPolaridad;
    });

    const toggleTag = (id: string) => {
        if (tagsSeleccionados.includes(id)) {
            setTagsSeleccionados((prev) => prev.filter((t) => t !== id));
        } else {
            if (tagsSeleccionados.length >= 3) {
                setErrorMsg("Puedes seleccionar un máximo de 3 frases representativas.");
                return;
            }
            setErrorMsg(null);
            setTagsSeleccionados((prev) => [...prev, id]);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);

        if (tagsSeleccionados.length < 1) {
            setErrorMsg("Por favor selecciona al menos 1 frase del catálogo para describir tu experiencia.");
            return;
        }
        if (tagsSeleccionados.length > 3) {
            setErrorMsg("Puedes seleccionar máximo 3 frases.");
            return;
        }

        setEnviando(true);

        try {
            const res = await crearTestimonioEstadiaAction({
                experienciaId: experiencia.id,
                calidadAprendizaje,
                apoyoTutorEmpresarial,
                ambienteLaboral,
                cumplimientoApoyos,
                recomiendaEstadia,
                tagsSeleccionados,
                esAnonimo
            });

            if (!res.success) {
                setErrorMsg(res.error || "No se pudo guardar la evaluación.");
            } else {
                if (onSuccess) onSuccess();
                onClose();
            }
        } catch (err: any) {
            setErrorMsg(err.message || "Error al conectar con el servidor.");
        } finally {
            setEnviando(false);
        }
    };

    const renderEstrellas = (valor: number, onChange: (v: number) => void) => {
        return (
            <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        type="button"
                        key={star}
                        onClick={() => onChange(star)}
                        className="p-1 text-stone-300 hover:text-amber-400 focus:outline-none transition-colors"
                    >
                        <Star
                            className={`w-5 h-5 ${
                                star <= valor
                                    ? "text-amber-400 fill-amber-400"
                                    : "text-stone-300 dark:text-stone-700"
                            }`}
                        />
                    </button>
                ))}
                <span className="text-xs font-bold text-stone-700 dark:text-stone-300 ml-1.5">
                    {valor}/5
                </span>
            </div>
        );
    };

    if (!mounted) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4 max-h-[92vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                    <div>
                        <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                            <span>{esEdicion ? "Actualizar mi Evaluación en" : "Evaluar Estadía en"}</span>
                            <span className="text-teal-600">{empresaNombre}</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                            Puesto acreditado: <span className="font-semibold text-stone-700 dark:text-stone-300">{experiencia.puestoFuncion}</span>
                        </p>
                    </div>
                    <button onClick={onClose} className="text-stone-400 hover:text-stone-600 p-1">
                        <XCircle className="w-5 h-5" />
                    </button>
                </div>

                {/* Banner Verificado */}
                <div className="p-3 bg-teal-50 dark:bg-teal-950/40 rounded-2xl border border-teal-100 dark:border-teal-900/40 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-teal-600 mt-0.5" />
                    <span className="text-[11px] leading-relaxed">
                        <strong>Evaluación Estructurada y Objetiva:</strong> Califica los rubros de tu estadía y selecciona hasta 3 frases de síntesis del catálogo oficial. Sin redacción libre para una comunidad transparente y constructiva.
                    </span>
                </div>

                {errorMsg && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-700 dark:text-red-300">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Rubros de Evaluación */}
                    <div className="space-y-2.5 bg-stone-50 dark:bg-stone-800/50 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-700">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                Calidad del Aprendizaje Profesional:
                            </span>
                            {renderEstrellas(calidadAprendizaje, setCalidadAprendizaje)}
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                Acompañamiento del Tutor Empresarial:
                            </span>
                            {renderEstrellas(apoyoTutorEmpresarial, setApoyoTutorEmpresarial)}
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                Ambiente Laboral y Respeto:
                            </span>
                            {renderEstrellas(ambienteLaboral, setAmbienteLaboral)}
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                Cumplimiento de Apoyos y Horarios:
                            </span>
                            {renderEstrellas(cumplimientoApoyos, setCumplimientoApoyos)}
                        </div>

                        <div className="pt-2 border-t border-stone-200/60 dark:border-stone-700/60 flex items-center justify-between text-xs">
                            <span className="font-bold text-stone-600 dark:text-stone-400">Promedio General Otorgado:</span>
                            <span className="font-black text-sm text-teal-700 dark:text-teal-400">{promedio}/5</span>
                        </div>
                    </div>

                    {/* Recomendación Booleana */}
                    <div className="flex items-center justify-between p-3.5 bg-stone-50 dark:bg-stone-800/50 rounded-2xl border border-stone-200 dark:border-stone-700">
                        <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                            ¿Recomiendas realizar estadías en esta empresa?
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setRecomiendaEstadia(true)}
                                className={`px-3 py-1 text-xs font-bold rounded-xl transition-all ${
                                    recomiendaEstadia
                                        ? "bg-teal-600 text-white shadow-xs"
                                        : "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
                                }`}
                            >
                                Sí
                            </button>
                            <button
                                type="button"
                                onClick={() => setRecomiendaEstadia(false)}
                                className={`px-3 py-1 text-xs font-bold rounded-xl transition-all ${
                                    !recomiendaEstadia
                                        ? "bg-rose-600 text-white shadow-xs"
                                        : "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
                                }`}
                            >
                                No
                            </button>
                        </div>
                    </div>

                    {/* Catálogo de Frases (Chips) */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                                <span>Selecciona entre 1 y 3 frases de síntesis ({tagsSeleccionados.length}/3)</span>
                            </label>

                            <div className="flex items-center gap-1 text-[10px]">
                                {(["TODAS", "POSITIVA", "NEUTRAL", "NEGATIVA"] as const).map((p) => (
                                    <button
                                        type="button"
                                        key={p}
                                        onClick={() => setFiltroPolaridad(p)}
                                        className={`px-2 py-0.5 rounded-lg font-semibold transition-colors ${
                                            (filtroPolaridad === p || (filtroPolaridad === "TODAS" && p === "TODAS"))
                                                ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                                                : "text-stone-400 hover:text-stone-700"
                                        }`}
                                    >
                                        {p === "TODAS" ? "Sugeridas" : p.charAt(0) + p.slice(1).toLowerCase()}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {cargando ? (
                            <div className="py-6 text-center text-xs text-stone-400">Cargando catálogo oficial...</div>
                        ) : (
                            <div className="flex flex-wrap gap-1.5 p-3 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/70 dark:border-stone-700 max-h-48 overflow-y-auto">
                                {frasesFiltradas.map((frase) => {
                                    const activo = tagsSeleccionados.includes(frase.id);
                                    return (
                                        <button
                                            type="button"
                                            key={frase.id}
                                            onClick={() => toggleTag(frase.id)}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                                                activo
                                                    ? "bg-teal-600 text-white font-bold shadow-xs scale-[1.02]"
                                                    : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:border-teal-400"
                                            }`}
                                        >
                                            {activo && <Check className="w-3 h-3 text-white shrink-0" />}
                                            <span>{frase.texto}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Casilla de Anonimato */}
                    <label className="flex items-start gap-3 p-3 bg-stone-50 dark:bg-stone-800/40 rounded-2xl border border-stone-200/80 dark:border-stone-700 cursor-pointer hover:bg-stone-100/50 transition-colors">
                        <input
                            type="checkbox"
                            checked={esAnonimo}
                            onChange={(e) => setEsAnonimo(e.target.checked)}
                            className="mt-0.5 rounded text-teal-600 focus:ring-teal-500 w-4 h-4 cursor-pointer"
                        />
                        <div className="text-xs">
                            <span className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                                <EyeOff className="w-3.5 h-3.5 text-stone-500" />
                                Publicar de forma anónima
                            </span>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-snug">
                                Tu nombre no será visible en el perfil público de la empresa. Se mostrará únicamente como <strong>"Estudiante Verificado"</strong> y tu carrera universitaria.
                            </p>
                        </div>
                    </label>

                    {/* Botonera Footer */}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 rounded-xl"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={enviando || tagsSeleccionados.length < 1 || tagsSeleccionados.length > 3}
                            className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                        >
                            {enviando ? "Guardando..." : esEdicion ? "Actualizar mi Evaluación" : "Publicar Evaluación"}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
