"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Building2, Briefcase, Trash2, ShieldCheck, Clock, MessageSquare, User } from "lucide-react";
import { toast } from "sonner";
import { establecerReaccionAction, retirarPublicacionAction } from "@/actions/comunidad/publicaciones";
import ModalReportar from "./ModalReportar";
import SeccionComentarios from "./SeccionComentarios";
import { TarjetaLogroPublicacion } from "./TarjetaLogroPublicacion";

interface PublicacionCardProps {
    publicacion: {
        id: number;
        contenido: string;
        audiencia: string;
        createdAt: Date | string;
        empresa?: {
            id: number;
            nombre_comercial: string;
            logo_url: string | null;
            estatus_verificacion: string;
        } | null;
        autorEstudiante?: {
            id: number;
            nombre: string;
            apellidoPaterno: string;
            foto_perfil_url: string | null;
            carrera?: { nombre: string };
        } | null;
        vacante: {
            id: number;
            titulo: string;
            modalidad: string;
            tipo_contrato: string;
            estatus: string;
            disponible: boolean;
        } | null;
        experiencia?: any;
        conteoLikes: number;
        conteoComentarios?: number;
        dioLike: boolean;
        esMio: boolean;
    };
    onRetirada?: (id: number) => void;
}

export default function PublicacionCard({ publicacion, onRetirada }: PublicacionCardProps) {
    const [dioLike, setDioLike] = useState(publicacion.dioLike);
    const [likes, setLikes] = useState(publicacion.conteoLikes);
    const [comentariosCount, setComentariosCount] = useState(publicacion.conteoComentarios || 0);
    const [mostrarComentarios, setMostrarComentarios] = useState(false);
    const [reaccionando, setReaccionando] = useState(false);
    const [retirando, setRetirando] = useState(false);

    const esEmpresa = !!publicacion.empresa;
    const autorNombre = esEmpresa
        ? publicacion.empresa?.nombre_comercial
        : `${publicacion.autorEstudiante?.nombre || "Estudiante"} ${publicacion.autorEstudiante?.apellidoPaterno || ""}`.trim();
    const autorSubtitulo = esEmpresa
        ? "Empresa Validada"
        : publicacion.autorEstudiante?.carrera?.nombre || "Comunidad Universitaria";
    const autorAvatar = esEmpresa ? publicacion.empresa?.logo_url : publicacion.autorEstudiante?.foto_perfil_url;

    const handleLike = async () => {
        if (reaccionando) return;
        const nuevoEstado = !dioLike;
        setDioLike(nuevoEstado);
        setLikes(prev => nuevoEstado ? prev + 1 : Math.max(0, prev - 1));
        setReaccionando(true);

        const res = await establecerReaccionAction({
            publicacionId: publicacion.id,
            meGusta: nuevoEstado,
        });

        setReaccionando(false);
        if (res.error) {
            setDioLike(!nuevoEstado);
            setLikes(prev => !nuevoEstado ? prev + 1 : Math.max(0, prev - 1));
            toast.error(res.error);
        }
    };

    const handleRetirar = async () => {
        if (!confirm("¿Estás seguro de que deseas retirar esta publicación?")) return;
        setRetirando(true);

        const res = await retirarPublicacionAction({
            publicacionId: publicacion.id,
        });

        setRetirando(false);
        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Publicación retirada.");
            if (onRetirada) onRetirada(publicacion.id);
        }
    };

    const fechaFormateada = new Date(publicacion.createdAt).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    return (
        <article className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all">
            {/* Cabecera del Autor */}
            <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 flex items-center justify-center shrink-0 border border-stone-200 dark:border-stone-700">
                        {autorAvatar ? (
                            <Image
                                src={autorAvatar}
                                alt={autorNombre || "Avatar"}
                                width={44}
                                height={44}
                                className="w-full h-full object-cover"
                            />
                        ) : esEmpresa ? (
                            <Building2 className="w-5 h-5 text-stone-400" />
                        ) : (
                            <User className="w-5 h-5 text-teal-600" />
                        )}
                    </div>
                    <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {esEmpresa ? (
                                <Link
                                    href={`/perfil-publico-empresa/${publicacion.empresa?.id}`}
                                    className="font-semibold text-stone-900 dark:text-stone-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-sm sm:text-base"
                                >
                                    {autorNombre}
                                </Link>
                            ) : (
                                <span className="font-semibold text-stone-900 dark:text-stone-100 text-sm sm:text-base">
                                    {autorNombre}
                                </span>
                            )}

                            {esEmpresa && publicacion.empresa?.estatus_verificacion === "APROBADA" && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 px-1.5 py-0.5 rounded border border-teal-200 dark:border-teal-800" title="Empresa Validada por Joby">
                                    <ShieldCheck className="w-3 h-3 text-teal-600" />
                                    <span>Validada</span>
                                </span>
                            )}

                            {!esEmpresa && (
                                <span className="text-[10px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 px-1.5 py-0.5 rounded">
                                    {autorSubtitulo}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-stone-400 mt-0.5">
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {fechaFormateada}
                            </span>
                            <span>•</span>
                            <span className="capitalize">{publicacion.audiencia === "PUBLICA" ? "Público" : "Comunidad Joby"}</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <ModalReportar
                        tipoDestino="PUBLICACION"
                        targetId={publicacion.id}
                        tituloElemento={`Publicación de ${autorNombre}`}
                    />
                    {publicacion.esMio && (
                        <button
                            type="button"
                            onClick={handleRetirar}
                            disabled={retirando}
                            className="p-1.5 text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition-colors rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
                            title="Retirar publicación"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Contenido Principal */}
            <p className="text-stone-800 dark:text-stone-200 text-sm sm:text-base leading-relaxed whitespace-pre-line mb-4">
                {publicacion.contenido}
            </p>

            {/* Tarjeta de Vacante Adjunta (si existe) */}
            {publicacion.vacante && esEmpresa && (
                <div className="mb-4 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl p-4 hover:border-teal-300 dark:hover:border-teal-800 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                            <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider flex items-center gap-1">
                                <Briefcase className="w-3.5 h-3.5" />
                                Vacante Oportunidad
                            </span>
                            <h4 className="font-semibold text-stone-900 dark:text-stone-100 text-sm sm:text-base">
                                {publicacion.vacante.titulo}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 flex-wrap">
                                <span>{publicacion.vacante.tipo_contrato}</span>
                                <span>•</span>
                                <span>{publicacion.vacante.modalidad}</span>
                            </div>
                        </div>

                        <div>
                            {publicacion.vacante.disponible ? (
                                <Link
                                    href={`/perfil-publico-empresa/${publicacion.empresa?.id}?vacante=${publicacion.vacante.id}`}
                                    className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shrink-0"
                                >
                                    Ver Vacante
                                </Link>
                            ) : (
                                <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-stone-500 bg-stone-200 dark:bg-stone-800 rounded-lg">
                                    Vacante Concluida
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Tarjeta de Logro / Experiencia Confirmada (Fase 4) */}
            {publicacion.experiencia && (
                <TarjetaLogroPublicacion experiencia={publicacion.experiencia} />
            )}

            {/* Acciones Inferiores (Likes y Comentarios) */}
            <div className="flex items-center justify-between pt-3 border-t border-stone-100 dark:border-stone-800/60">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleLike}
                        disabled={reaccionando}
                        className={`inline-flex items-center gap-2 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg transition-all ${
                            dioLike
                                ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400 font-semibold"
                                : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                        }`}
                    >
                        <Heart className={`w-4 h-4 transition-transform active:scale-125 ${dioLike ? "fill-current text-rose-600 dark:text-rose-400" : ""}`} />
                        <span>{likes}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setMostrarComentarios(prev => !prev)}
                        className={`inline-flex items-center gap-2 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg transition-all ${
                            mostrarComentarios
                                ? "text-teal-700 bg-teal-50 dark:bg-teal-950/40 font-semibold"
                                : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                        }`}
                    >
                        <MessageSquare className="w-4 h-4" />
                        <span>{comentariosCount}</span>
                        <span className="hidden sm:inline">comentario{comentariosCount !== 1 ? "s" : ""}</span>
                    </button>
                </div>

                <div className="text-xs text-stone-400">
                    Joby Comunidad
                </div>
            </div>

            {/* Desplegable de Comentarios */}
            {mostrarComentarios && (
                <SeccionComentarios
                    publicacionId={publicacion.id}
                    onComentarioAgregado={() => setComentariosCount(prev => prev + 1)}
                    onComentarioEliminado={() => setComentariosCount(prev => Math.max(0, prev - 1))}
                />
            )}
        </article>
    );
}

