"use client";

import { useState } from "react";
import { crearTestimonioEstadiaAction } from "@/actions/empresas/testimonios";
import { Star, XCircle, CheckCircle2, ShieldCheck } from "lucide-react";

interface Props {
    experiencia: {
        id: number;
        puestoFuncion: string;
        tipo: string;
    };
    empresaNombre: string;
    onClose: () => void;
    onSuccess?: () => void;
}

export default function ModalCrearTestimonio({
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
    const [comentario, setComentario] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setEnviando(true);

        try {
            const res = await crearTestimonioEstadiaAction({
                experienciaId: experiencia.id,
                calidadAprendizaje,
                apoyoTutorEmpresarial,
                ambienteLaboral,
                cumplimientoApoyos,
                recomiendaEstadia,
                comentario
            });

            if (!res.success) {
                setErrorMsg(res.error || "No se pudo guardar la evaluación.");
            } else {
                alert(res.mensaje || "¡Evaluación registrada!");
                if (onSuccess) onSuccess();
                onClose();
            }
        } catch (err: any) {
            setErrorMsg(err.message || "Error al conectar.");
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

    return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                    <div>
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                            Evaluar Estadía en {empresaNombre}
                        </h3>
                        <p className="text-xs text-stone-500">
                            Experiencia verificada: {experiencia.puestoFuncion}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-stone-400 hover:text-stone-600 p-1">
                        <XCircle className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-3 bg-teal-50 dark:bg-teal-950/40 rounded-xl border border-teal-100 dark:border-teal-900/40 text-xs text-teal-800 dark:text-teal-300 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                        <strong>Acreditación Confirmada:</strong> Solo estudiantes con estadía validada pueden emitir este testimonio. Tu evaluación es objetiva y ayuda a futuros compañeros.
                    </span>
                </div>

                {errorMsg && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-700 dark:text-red-300">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Rubros de Evaluación */}
                    <div className="space-y-3 bg-stone-50 dark:bg-stone-800/50 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-700">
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
                                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                                    recomiendaEstadia
                                        ? "bg-teal-600 text-white"
                                        : "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
                                }`}
                            >
                                Sí
                            </button>
                            <button
                                type="button"
                                onClick={() => setRecomiendaEstadia(false)}
                                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                                    !recomiendaEstadia
                                        ? "bg-red-600 text-white"
                                        : "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
                                }`}
                            >
                                No
                            </button>
                        </div>
                    </div>

                    {/* Comentario Abierto */}
                    <div>
                        <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                            Comentario y Consejos para otros Alumnos (15 a 1,000 caracteres) *
                        </label>
                        <textarea
                            required
                            rows={3}
                            value={comentario}
                            onChange={(e) => setComentario(e.target.value)}
                            placeholder="Describe qué proyectos realizaste, qué herramientas utilizaste y qué consejos le darías al próximo practicante..."
                            className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 rounded-xl"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={enviando || comentario.trim().length < 15}
                            className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                        >
                            {enviando ? "Guardando..." : "Publicar Testimonio"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
