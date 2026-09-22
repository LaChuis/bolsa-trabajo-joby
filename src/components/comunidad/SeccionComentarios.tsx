"use client";

import React, { useState, useEffect } from "react";
import {
    crearComentarioAction,
    eliminarComentarioAction,
    obtenerComentariosPublicacionAction
} from "@/actions/comunidad/comentarios";
import { Send, Trash2, User, Building2, Loader2, AlertCircle } from "lucide-react";
import ModalReportar from "./ModalReportar";

interface SeccionComentariosProps {
    publicacionId: number;
    onComentarioAgregado?: () => void;
    onComentarioEliminado?: () => void;
}

export default function SeccionComentarios({
    publicacionId,
    onComentarioAgregado,
    onComentarioEliminado
}: SeccionComentariosProps) {
    const [comentarios, setComentarios] = useState<any[]>([]);
    const [cargando, setCargando] = useState(true);
    const [texto, setTexto] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        cargarComentarios();
    }, [publicacionId]);

    async function cargarComentarios() {
        setCargando(true);
        try {
            const data = await obtenerComentariosPublicacionAction({ publicacionId });
            setComentarios(data);
        } catch (err) {
            console.error("Error al cargar comentarios:", err);
        } finally {
            setCargando(false);
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const limpio = texto.trim();
        if (!limpio || enviando) return;

        setEnviando(true);
        setError(null);
        try {
            const res = await crearComentarioAction({
                publicacionId,
                contenido: limpio
            });

            if (res.success && res.comentario) {
                setTexto("");
                setComentarios(prev => [...prev, res.comentario]);
                if (onComentarioAgregado) onComentarioAgregado();
            } else {
                setError(res.error || "No se pudo publicar el comentario.");
            }
        } catch (err) {
            setError("Error al enviar el comentario.");
        } finally {
            setEnviando(false);
        }
    }

    async function handleEliminar(comentarioId: number) {
        if (!confirm("¿Deseas eliminar este comentario?")) return;
        try {
            const res = await eliminarComentarioAction({ comentarioId });
            if (res.success) {
                setComentarios(prev => prev.filter(c => c.id !== comentarioId));
                if (onComentarioEliminado) onComentarioEliminado();
            } else {
                alert(res.error || "No se pudo eliminar.");
            }
        } catch (err) {
            alert("Error al eliminar comentario.");
        }
    }

    return (
        <div className="mt-4 pt-4 border-t border-stone-100 dark:border-stone-800 space-y-4">
            {/* Formulario de comentario rápido */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                    type="text"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Escribe un comentario profesional..."
                    maxLength={500}
                    disabled={enviando}
                    className="flex-1 px-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 dark:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                />
                <button
                    type="submit"
                    disabled={enviando || !texto.trim()}
                    className="p-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 shrink-0 shadow-sm"
                >
                    {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
            </form>

            {error && (
                <div className="p-2.5 bg-red-50 text-red-700 rounded-xl text-xs flex items-center gap-2 border border-red-100">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Lista de comentarios */}
            {cargando ? (
                <div className="py-4 text-center text-stone-400 flex items-center justify-center gap-2 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                    <span>Cargando comentarios...</span>
                </div>
            ) : comentarios.length === 0 ? (
                <p className="text-xs text-stone-400 italic py-2 text-center">
                    Sé el primero en comentar esta publicación.
                </p>
            ) : (
                <div className="space-y-3">
                    {comentarios.map(c => {
                        const perfil = c.autorPerfil;
                        const esEmpresa = !!perfil.empresa;
                        const nombre = esEmpresa
                            ? perfil.empresa?.nombre_comercial
                            : `${perfil.estudiante?.nombre || "Usuario"} ${perfil.estudiante?.apellidoPaterno || ""}`.trim();
                        const subtitulo = esEmpresa
                            ? "Empresa Verificada"
                            : perfil.estudiante?.carrera?.nombre || "Estudiante UTCH";
                        const avatar = esEmpresa ? perfil.empresa?.logo_url : perfil.estudiante?.foto_perfil_url;

                        return (
                            <div
                                key={c.id}
                                className="flex items-start gap-2.5 p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 text-xs"
                            >
                                <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 flex items-center justify-center shrink-0 overflow-hidden font-bold text-[11px]">
                                    {avatar ? (
                                        <img src={avatar} alt={nombre} className="w-full h-full object-cover" />
                                    ) : esEmpresa ? (
                                        <Building2 className="w-4 h-4" />
                                    ) : (
                                        <User className="w-4 h-4" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-bold text-stone-900 dark:text-stone-100 truncate">
                                                {nombre}
                                            </span>
                                            <span className="text-[10px] text-stone-400 truncate">
                                                • {subtitulo}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <ModalReportar
                                                tipoDestino="COMENTARIO"
                                                targetId={c.id}
                                                tituloElemento={`Comentario de ${nombre}`}
                                            />
                                            <button
                                                onClick={() => handleEliminar(c.id)}
                                                className="text-stone-400 hover:text-red-600 p-1 transition-colors"
                                                title="Eliminar comentario"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <p className="mt-1 text-stone-700 dark:text-stone-300 font-medium whitespace-pre-wrap leading-relaxed">
                                        {c.contenido}
                                    </p>

                                    <span className="text-[10px] text-stone-400 mt-1 block">
                                        {new Date(c.createdAt).toLocaleDateString([], {
                                            month: "short",
                                            day: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit"
                                        })}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
