"use client";

import React, { useState, useEffect } from "react";
import {
    X,
    Briefcase,
    Building2,
    Calendar,
    Sparkles,
    Check,
    Loader2,
    AlertCircle,
    Info,
    FileText
} from "lucide-react";
import { crearExperienciaAction, editarExperienciaAction } from "@/actions/experiencias/gestion";
import { TipoExperiencia } from "@prisma/client";

interface EmpresaMin {
    id: number;
    nombre_comercial: string;
    logo_url?: string | null;
}

interface ModalExperienciaProps {
    isOpen: boolean;
    onClose: () => void;
    onGuardadoExitoso: () => void;
    experienciaAEditar?: any | null;
    empresasDisponibles: EmpresaMin[];
}

export function ModalExperiencia({
    isOpen,
    onClose,
    onGuardadoExitoso,
    experienciaAEditar,
    empresasDisponibles
}: ModalExperienciaProps) {
    const esEdicion = !!experienciaAEditar;

    const [tipo, setTipo] = useState<TipoExperiencia>("ESTADIA_PRACTICAS");
    const [esEmpresaJoby, setEsEmpresaJoby] = useState(true);
    const [empresaId, setEmpresaId] = useState<number | null>(null);
    const [empresaNombreExterno, setEmpresaNombreExterno] = useState("");
    const [puestoFuncion, setPuestoFuncion] = useState("");
    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFin, setFechaFin] = useState("");
    const [esActual, setEsActual] = useState(false);
    const [actividades, setActividades] = useState("");
    const [habilidadesTexto, setHabilidadesTexto] = useState("");
    const [aportacionLogro, setAportacionLogro] = useState("");
    const [archivoEvidenciaUrl, setArchivoEvidenciaUrl] = useState("");

    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (experienciaAEditar) {
            setTipo(experienciaAEditar.tipo || "ESTADIA_PRACTICAS");
            if (experienciaAEditar.empresaId) {
                setEsEmpresaJoby(true);
                setEmpresaId(experienciaAEditar.empresaId);
                setEmpresaNombreExterno("");
            } else {
                setEsEmpresaJoby(false);
                setEmpresaId(null);
                setEmpresaNombreExterno(experienciaAEditar.empresaNombreExterno || "");
            }
            setPuestoFuncion(experienciaAEditar.puestoFuncion || "");
            setFechaInicio(experienciaAEditar.fechaInicio ? new Date(experienciaAEditar.fechaInicio).toISOString().split("T")[0] : "");
            setFechaFin(experienciaAEditar.fechaFin ? new Date(experienciaAEditar.fechaFin).toISOString().split("T")[0] : "");
            setEsActual(experienciaAEditar.esActual || false);
            setActividades(experienciaAEditar.actividades || "");
            setHabilidadesTexto(Array.isArray(experienciaAEditar.habilidades) ? experienciaAEditar.habilidades.join(", ") : "");
            setAportacionLogro(experienciaAEditar.aportacionLogro || "");
            setArchivoEvidenciaUrl(experienciaAEditar.archivoEvidenciaUrl || "");
        } else {
            // Reset
            setTipo("ESTADIA_PRACTICAS");
            setEsEmpresaJoby(true);
            setEmpresaId(empresasDisponibles[0]?.id || null);
            setEmpresaNombreExterno("");
            setPuestoFuncion("");
            setFechaInicio("");
            setFechaFin("");
            setEsActual(false);
            setActividades("");
            setHabilidadesTexto("");
            setAportacionLogro("");
            setArchivoEvidenciaUrl("");
        }
        setError(null);
    }, [experienciaAEditar, isOpen, empresasDisponibles]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!puestoFuncion.trim()) {
            setError("Ingresa el puesto, rol o función desempeñada.");
            return;
        }

        if (esEmpresaJoby && !empresaId) {
            setError("Selecciona una empresa registrada en Joby o cambia a empresa externa.");
            return;
        }

        if (!esEmpresaJoby && !empresaNombreExterno.trim()) {
            setError("Escribe el nombre de la empresa u organización externa.");
            return;
        }

        if (!fechaInicio) {
            setError("Indica la fecha de inicio.");
            return;
        }

        if (!esActual && !fechaFin) {
            setError("Indica la fecha de conclusión o marca la casilla 'Actualmente en esta posición'.");
            return;
        }

        setGuardando(true);

        const habilidadesArray = habilidadesTexto
            .split(",")
            .map(h => h.trim())
            .filter(Boolean);

        try {
            if (esEdicion) {
                const res = await editarExperienciaAction({
                    experienciaId: experienciaAEditar.id,
                    tipo,
                    puestoFuncion,
                    empresaId: esEmpresaJoby ? empresaId : null,
                    empresaNombreExterno: esEmpresaJoby ? null : empresaNombreExterno,
                    fechaInicio,
                    fechaFin: esActual ? null : fechaFin,
                    esActual,
                    actividades,
                    habilidades: habilidadesArray,
                    aportacionLogro,
                    archivoEvidenciaUrl
                });

                if (res.success) {
                    onGuardadoExitoso();
                    onClose();
                } else {
                    setError(res.error || "No se pudo actualizar la experiencia.");
                }
            } else {
                const res = await crearExperienciaAction({
                    tipo,
                    puestoFuncion,
                    empresaId: esEmpresaJoby ? empresaId : null,
                    empresaNombreExterno: esEmpresaJoby ? null : empresaNombreExterno,
                    fechaInicio,
                    fechaFin: esActual ? null : fechaFin,
                    esActual,
                    actividades,
                    habilidades: habilidadesArray,
                    aportacionLogro,
                    archivoEvidenciaUrl
                });

                if (res.success) {
                    onGuardadoExitoso();
                    onClose();
                } else {
                    setError(res.error || "No se pudo registrar la experiencia.");
                }
            }
        } catch (err) {
            setError("Error inesperado al procesar la experiencia.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-100 my-8">
                {/* Cabecera */}
                <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                            <Briefcase className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">
                                {esEdicion ? "Editar Experiencia o Práctica" : "Registrar Nueva Experiencia"}
                            </h3>
                            <p className="text-xs text-gray-500">
                                Incorpora tus prácticas, servicio social o proyectos profesionales a tu expediente Joby.
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Error feedback */}
                {error && (
                    <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                    {/* Tipo de Experiencia */}
                    <div>
                        <label className="font-bold text-gray-700 block mb-1">Tipo de Experiencia</label>
                        <select
                            value={tipo}
                            onChange={e => setTipo(e.target.value as TipoExperiencia)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-200"
                        >
                            <option value="ESTADIA_PRACTICAS">Estadía Profesional / Prácticas</option>
                            <option value="SERVICIO_SOCIAL">Servicio Social</option>
                            <option value="EMPLEO_FORMAL">Empleo Formal / Contratación</option>
                            <option value="PROYECTO_INTEGRADOR">Proyecto Integrador / Académico</option>
                            <option value="OTRO">Otro tipo de experiencia</option>
                        </select>
                    </div>

                    {/* Selector de Empresa: Joby vs Externa */}
                    <div>
                        <label className="font-bold text-gray-700 block mb-1">Empresa u Organización</label>
                        <div className="flex gap-2 mb-2">
                            <button
                                type="button"
                                onClick={() => setEsEmpresaJoby(true)}
                                className={`flex-1 py-1.5 px-3 rounded-lg font-bold transition-all ${
                                    esEmpresaJoby
                                        ? "bg-teal-700 text-white shadow-xs"
                                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                }`}
                            >
                                Empresa en Joby (Permite validación)
                            </button>
                            <button
                                type="button"
                                onClick={() => setEsEmpresaJoby(false)}
                                className={`flex-1 py-1.5 px-3 rounded-lg font-bold transition-all ${
                                    !esEmpresaJoby
                                        ? "bg-teal-700 text-white shadow-xs"
                                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                }`}
                            >
                                Empresa Externa
                            </button>
                        </div>

                        {esEmpresaJoby ? (
                            <select
                                value={empresaId || ""}
                                onChange={e => setEmpresaId(e.target.value ? parseInt(e.target.value, 10) : null)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-200"
                            >
                                <option value="">-- Seleccionar empresa registrada --</option>
                                {empresasDisponibles.map(emp => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.nombre_comercial}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                placeholder="Nombre de la empresa u organismo externo"
                                value={empresaNombreExterno}
                                onChange={e => setEmpresaNombreExterno(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-200"
                            />
                        )}
                    </div>

                    {/* Puesto o Función */}
                    <div>
                        <label className="font-bold text-gray-700 block mb-1">Puesto o Función Desempeñada *</label>
                        <input
                            type="text"
                            placeholder="Ej: Desarrollador Frontend Trainee, Asistente de Logística, etc."
                            value={puestoFuncion}
                            onChange={e => setPuestoFuncion(e.target.value)}
                            maxLength={140}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-200"
                        />
                    </div>

                    {/* Fechas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="font-bold text-gray-700 block mb-1">Fecha de Inicio *</label>
                            <input
                                type="date"
                                value={fechaInicio}
                                onChange={e => setFechaInicio(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-gray-700 block mb-1">Fecha de Fin</label>
                            <input
                                type="date"
                                disabled={esActual}
                                value={fechaFin}
                                onChange={e => setFechaFin(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 disabled:opacity-40"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="esActualCheck"
                            checked={esActual}
                            onChange={e => setEsActual(e.target.checked)}
                            className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                        />
                        <label htmlFor="esActualCheck" className="text-gray-700 font-medium cursor-pointer">
                            Actualmente me encuentro desempeñando esta práctica o puesto
                        </label>
                    </div>

                    {/* Aportación Concreta o Logro */}
                    <div>
                        <label className="font-bold text-gray-700 block mb-1 flex items-center justify-between">
                            <span>Aportación Concreta o Logro Principal</span>
                            <span className="text-[10px] text-teal-700 font-semibold flex items-center gap-1">
                                <Sparkles className="w-3 h-3" /> Recomendado para validar
                            </span>
                        </label>
                        <textarea
                            rows={3}
                            placeholder="Ej: Concluí la migración del catálogo de inventario y optimicé las consultas de la base de datos..."
                            value={aportacionLogro}
                            onChange={e => setAportacionLogro(e.target.value)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500 resize-none"
                        />
                    </div>

                    {/* Habilidades aplicadas */}
                    <div>
                        <label className="font-bold text-gray-700 block mb-1">Habilidades Aplicadas (separadas por coma)</label>
                        <input
                            type="text"
                            placeholder="Ej: React, Trabajo en equipo, SQL, Scrum"
                            value={habilidadesTexto}
                            onChange={e => setHabilidadesTexto(e.target.value)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-teal-500"
                        />
                    </div>

                    {/* Nota de Acreditación */}
                    <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-100 text-[11px] text-teal-900 leading-relaxed flex items-start gap-2">
                        <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                        <div>
                            <strong>Trazabilidad y Respaldo:</strong> Se guardará la versión exacta registrada. Si posteriormente editas hechos confirmados (fechas o funciones), la experiencia requerirá una nueva revisión para reactivar la insignia.
                        </div>
                    </div>

                    {/* Acciones */}
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={guardando}
                            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl font-bold"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={guardando}
                            className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-xl flex items-center gap-2 shadow-md shadow-teal-700/20 disabled:opacity-60 transition-all"
                        >
                            {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            {esEdicion ? "Guardar Cambios" : "Registrar Experiencia"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
