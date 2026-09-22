"use client";

import React, { useState, useEffect } from "react";
import {
    obtenerMisDocumentosAction,
    subirDocumentoEstudianteAction,
    eliminarDocumentoEstudianteAction,
    revocarPermisoDocumentoAction
} from "@/actions/chat/documentos";
import {
    FileText,
    Upload,
    Trash2,
    ShieldX,
    Eye,
    Plus,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Building2,
    Clock,
    FolderKanban
} from "lucide-react";

export function SeccionMisDocumentos() {
    const [documentos, setDocumentos] = useState<any[]>([]);
    const [cargando, setCargando] = useState(true);
    const [modalSubirOpen, setModalSubirOpen] = useState(false);

    // Formulario de subida
    const [titulo, setTitulo] = useState("");
    const [tipo, setTipo] = useState<string>("CV");
    const [archivo, setArchivo] = useState<File | null>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [exitoMsg, setExitoMsg] = useState<string | null>(null);

    useEffect(() => {
        cargar();
    }, []);

    async function cargar() {
        setCargando(true);
        try {
            const docs = await obtenerMisDocumentosAction();
            setDocumentos(docs);
        } catch (err) {
            console.error(err);
        } finally {
            setCargando(false);
        }
    }

    async function handleSubir(e: React.FormEvent) {
        e.preventDefault();
        if (!archivo || !titulo.trim()) {
            setError("Completa todos los campos requeridos.");
            return;
        }

        setSubiendo(true);
        setError(null);
        try {
            const fd = new FormData();
            fd.append("archivo", archivo);
            fd.append("titulo", titulo.trim());
            fd.append("tipo", tipo);

            const res = await subirDocumentoEstudianteAction(fd);
            if (res.success && res.documento) {
                setExitoMsg("Documento agregado exitosamente a tu biblioteca.");
                setTitulo("");
                setArchivo(null);
                setModalSubirOpen(false);
                await cargar();
                setTimeout(() => setExitoMsg(null), 3000);
            } else {
                setError(res.error || "No se pudo subir el archivo.");
            }
        } catch (err) {
            setError("Error al procesar el archivo.");
        } finally {
            setSubiendo(false);
        }
    }

    async function handleEliminar(docId: number) {
        if (!confirm("¿Eliminar este documento de tu biblioteca? Los accesos otorgados a empresas en conversaciones se revocarán automáticamente.")) {
            return;
        }

        try {
            const res = await eliminarDocumentoEstudianteAction({ documentoId: docId });
            if (res.success) {
                setDocumentos(prev => prev.filter(d => d.id !== docId));
                setExitoMsg("Documento eliminado correctamente.");
                setTimeout(() => setExitoMsg(null), 3000);
            } else {
                alert(res.error || "Error al eliminar el documento.");
            }
        } catch (err) {
            alert("Error de conexión al eliminar.");
        }
    }

    async function handleRevocar(permisoId: number) {
        if (!confirm("¿Revocar el acceso a esta empresa? Ya no podrán consultar este archivo.")) {
            return;
        }

        try {
            const res = await revocarPermisoDocumentoAction({ permisoId });
            if (res.success) {
                await cargar();
            } else {
                alert(res.error || "Error al revocar.");
            }
        } catch (err) {
            alert("Error al revocar acceso.");
        }
    }

    return (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                        <FolderKanban className="w-5 h-5 text-teal-600" />
                        Mis Documentos y Biblioteca Personal
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Administra archivos complementarios que puedes compartir de forma granular y revocable en tus conversaciones.
                    </p>
                </div>
                <button
                    onClick={() => setModalSubirOpen(true)}
                    className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 shrink-0"
                >
                    <Plus className="w-4 h-4" /> Agregar Documento
                </button>
            </div>

            {exitoMsg && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs flex items-center gap-2 border border-emerald-100 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{exitoMsg}</span>
                </div>
            )}

            {cargando ? (
                <div className="py-8 text-center text-gray-400 flex flex-col items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
                    <span className="text-xs">Cargando biblioteca personal...</span>
                </div>
            ) : documentos.length === 0 ? (
                <div className="py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 p-6">
                    <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-gray-700">No tienes documentos adicionales subidos</p>
                    <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1">
                        Sube tu portafolio, constancias, certificaciones o un CV alternativo para compartir con empresas en tus chats privados.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {documentos.map(doc => {
                        const permisosActivos = doc.permisos || [];
                        return (
                            <div
                                key={doc.id}
                                className="p-4 rounded-2xl border border-gray-200/80 bg-gray-50/40 hover:bg-white hover:shadow-xs transition-all space-y-3"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
                                            <FileText className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-sm font-bold text-gray-800 truncate">{doc.titulo}</h4>
                                            <div className="flex items-center gap-2 mt-0.5">
                                                <span className="text-[10px] uppercase font-bold bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded">
                                                    {doc.tipo}
                                                </span>
                                                <span className="text-[11px] text-gray-400">
                                                    {(doc.archivoPesoBytes / (1024 * 1024)).toFixed(1)} MB
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => handleEliminar(doc.id)}
                                        className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                                        title="Eliminar de mi biblioteca"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Empresas con acceso activo */}
                                <div className="pt-2 border-t border-gray-200/60">
                                    <p className="text-[11px] font-semibold text-gray-500 mb-1.5 flex items-center justify-between">
                                        <span>Permisos compartidos:</span>
                                        <span className="font-bold text-teal-700">
                                            {permisosActivos.length} empresa{permisosActivos.length !== 1 ? "s" : ""}
                                        </span>
                                    </p>

                                    {permisosActivos.length === 0 ? (
                                        <p className="text-[11px] text-gray-400 italic">No está compartido con ninguna empresa.</p>
                                    ) : (
                                        <div className="space-y-1.5">
                                            {permisosActivos.map((p: any) => (
                                                <div
                                                    key={p.id}
                                                    className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-xl border border-gray-100"
                                                >
                                                    <span className="font-medium text-gray-700 truncate max-w-[160px]">
                                                        {p.beneficiario?.empresa?.nombre_comercial || "Empresa"}
                                                    </span>
                                                    <button
                                                        onClick={() => handleRevocar(p.id)}
                                                        className="text-[10px] font-bold text-red-600 hover:underline shrink-0"
                                                    >
                                                        Revocar
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal de subida */}
            {modalSubirOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-gray-100 space-y-4">
                        <h3 className="font-bold text-gray-900 text-base">Agregar Documento a mi Biblioteca</h3>

                        {error && (
                            <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs flex items-center gap-2 border border-red-100">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubir} className="space-y-3.5">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                                    Título *
                                </label>
                                <input
                                    type="text"
                                    value={titulo}
                                    onChange={(e) => setTitulo(e.target.value)}
                                    placeholder="Ej. Constancia de Inglés B2, Portafolio Web"
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                                    Tipo de Documento *
                                </label>
                                <select
                                    value={tipo}
                                    onChange={(e) => setTipo(e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium bg-white"
                                >
                                    <option value="CV">Currículum Vitae (CV)</option>
                                    <option value="PORTAFOLIO">Portafolio / Proyectos</option>
                                    <option value="KARDEX">Kardex de Calificaciones</option>
                                    <option value="CONSTANCIA">Constancia de Estudios</option>
                                    <option value="CERTIFICACION">Certificación Oficial</option>
                                    <option value="OTRO">Otro Documento</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                                    Archivo (PDF, DOCX, PNG o JPG hasta 5MB) *
                                </label>
                                <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center relative bg-gray-50/50 hover:border-teal-400 transition-colors">
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                        onChange={(e) => setArchivo(e.target.files?.[0] || null)}
                                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                        required
                                    />
                                    <Upload className="w-6 h-6 text-teal-600 mx-auto mb-1" />
                                    {archivo ? (
                                        <p className="text-xs font-bold text-gray-800 truncate">{archivo.name}</p>
                                    ) : (
                                        <p className="text-xs text-gray-500">Haz clic para seleccionar archivo</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalSubirOpen(false)}
                                    className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={subiendo}
                                    className="flex-1 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
                                >
                                    {subiendo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                    {subiendo ? "Guardando..." : "Guardar en Biblioteca"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
