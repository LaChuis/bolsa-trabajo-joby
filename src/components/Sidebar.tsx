"use client";

import { logoutAction } from "@/actions/auth";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
    AlertTriangle,
    Search,
    FileText,
    Users,
    MessageSquare,
    User,
    Settings,
    LogOut,
    ChevronDown,
    ChevronUp,
    MapPin,
    Briefcase,
    GraduationCap,
    Languages,
    CheckCircle2,
    Sparkles,
    X
} from "lucide-react";

interface SidebarProps {
    perfil?: {
        nombre: string;
        carrera: string;
        universidad: string;
        ubicacion: string | null;
        progreso: number;
        faltantes?: string[];
        faltantesAlerta?: string[];
        perfilCompletado?: boolean;
        idiomas: string[];
        fotoUrl?: string | null;
        buscando: string | null;
    };
    onClose?: () => void;
}

export default function Sidebar({ perfil, onClose }: SidebarProps) {
    const pathname = usePathname();
    const [modalSalir, setModalSalir] = useState(false);
    const [detallesExpandidos, setDetallesExpandidos] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const abrirMensajeriaFlotante = () => {
        window.dispatchEvent(new CustomEvent("toggle-mensajeria-flotante"));
        if (onClose) onClose();
    };

    return (
        <>
            <aside className="flex flex-col w-72 lg:w-76 bg-white border-r border-slate-200/80 h-screen sticky top-0 rounded-r-2xl shadow-sm z-40 overflow-y-auto no-scrollbar transition-all">
                {/* Header Logo */}
                <div className="p-5 pb-3 flex items-center justify-between border-b border-slate-100">
                    <Link href="/inicio" className="flex items-center gap-2.5 group">
                        <div className="w-8 h-8 bg-gradient-to-tr from-teal-700 to-emerald-500 rounded-xl flex items-center justify-center text-white font-extrabold italic text-xs shadow-xs group-hover:scale-105 transition-transform">
                            UT
                        </div>
                        <div className="flex items-baseline gap-1.5">
                            <span className="font-extrabold text-teal-900 text-xl tracking-tight">Joby</span>
                            <span className="text-[11px] text-slate-400 font-medium">· UT Chetumal</span>
                        </div>
                    </Link>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="md:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                            aria-label="Cerrar menú"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    )}
                </div>

                {/* Resumen del Perfil - Rediseñado, estilizado y compacto (No saturado) */}
                <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/40">
                    <div className="flex items-center gap-3">
                        {/* Avatar con doble aro y estado activo */}
                        <div className="relative w-13 h-13 rounded-full bg-gradient-to-br from-teal-100 to-emerald-100 p-0.5 shadow-2xs shrink-0">
                            {perfil?.fotoUrl ? (
                                <img
                                    src={perfil.fotoUrl}
                                    alt="Foto de perfil"
                                    className="w-full h-full rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full rounded-full bg-teal-50 flex items-center justify-center text-teal-800 font-bold text-lg">
                                    {perfil ? perfil.nombre.charAt(0) : "U"}
                                </div>
                            )}
                            <span
                                className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full shadow-xs"
                                title="En línea"
                            ></span>
                        </div>

                        {/* Nombre y Carrera */}
                        <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-slate-800 text-sm truncate leading-tight">
                                {perfil ? perfil.nombre : "Cargando..."}
                            </h3>
                            <p className="text-[11px] font-medium text-teal-700/90 truncate mt-0.5">
                                {perfil ? perfil.carrera : "Cargando carrera"}
                            </p>

                            {/* Badge de estado del perfil compacto */}
                            <div className="mt-1.5 flex items-center gap-1.5">
                                {perfil?.perfilCompletado || (perfil && perfil.progreso >= 100) ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                        Perfil completo
                                    </span>
                                ) : perfil ? (
                                    <div className="flex items-center gap-1.5 w-full">
                                        <div className="flex-1 bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                                            <div
                                                className="bg-teal-600 h-full rounded-full transition-all duration-500"
                                                style={{ width: `${perfil.progreso}%` }}
                                            ></div>
                                        </div>
                                        <span className="text-[10px] font-bold text-teal-800">
                                            {perfil.progreso}%
                                        </span>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    {/* Fila de micro-chips informativos discretos */}
                    {perfil && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            {perfil.ubicacion && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-md shadow-2xs">
                                    <MapPin className="w-2.5 h-2.5 text-teal-600" />
                                    {perfil.ubicacion.split(",")[0]}
                                </span>
                            )}
                            {perfil.buscando && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-md shadow-2xs capitalize">
                                    <Briefcase className="w-2.5 h-2.5 text-teal-600" />
                                    {perfil.buscando.split(",")[0].toLowerCase()}
                                </span>
                            )}
                            {perfil.idiomas && perfil.idiomas.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-md shadow-2xs">
                                    <Languages className="w-2.5 h-2.5 text-teal-600" />
                                    {perfil.idiomas.length} idioma{perfil.idiomas.length > 1 ? "s" : ""}
                                </span>
                            )}
                        </div>
                    )}

                    {/* Botón Acordeón para ver detalles sin saturar la pantalla */}
                    {perfil && (
                        <div className="mt-2.5">
                            <button
                                type="button"
                                onClick={() => setDetallesExpandidos(!detallesExpandidos)}
                                className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500 hover:text-teal-700 py-1 transition-colors group"
                            >
                                <span>{detallesExpandidos ? "Ocultar detalles" : "Ver detalles del perfil"}</span>
                                {detallesExpandidos ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-700" />
                                ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-700" />
                                )}
                            </button>

                            {/* Acordeón desplegable estilizado */}
                            {detallesExpandidos && (
                                <div className="mt-2 p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-2.5 text-xs animate-in fade-in slide-in-from-top-2 duration-150">
                                    <div className="flex items-start gap-2 text-slate-700">
                                        <GraduationCap className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                                        <span className="text-[11px] font-medium">{perfil.universidad}</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-slate-700">
                                        <MapPin className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                                        <span className="text-[11px]">{perfil.ubicacion || "Ubicación pendiente"}</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-slate-700">
                                        <Briefcase className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                                        <span className="text-[11px] capitalize">Busca: {perfil.buscando?.toLowerCase() || "No especificado"}</span>
                                    </div>

                                    {/* Idiomas */}
                                    <div className="pt-1 border-t border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Idiomas</p>
                                        <div className="flex flex-wrap gap-1">
                                            {perfil.idiomas && perfil.idiomas.length > 0 ? (
                                                perfil.idiomas.map((idioma, idx) => (
                                                    <span key={idx} className="text-[10px] bg-teal-50 text-teal-800 px-2 py-0.5 rounded font-medium border border-teal-100">
                                                        {idioma}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-[10px] italic text-slate-400">Sin idiomas</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Alertas de campos faltantes si aplican */}
                                    {perfil.faltantesAlerta && perfil.faltantesAlerta.length > 0 && (
                                        <div className="bg-amber-50 p-2 rounded-lg border border-amber-200/60 text-[10px] text-amber-800">
                                            <p className="font-bold flex items-center gap-1 mb-1">
                                                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                                Atención requerida:
                                            </p>
                                            <ul className="list-disc list-inside space-y-0.5 text-amber-900/80">
                                                {perfil.faltantesAlerta.map((f, i) => (
                                                    <li key={i}>{f}</li>
                                                ))}
                                            </ul>
                                            <Link
                                                href="/perfil/editar/paso-1"
                                                className="mt-1.5 block text-center font-bold text-teal-700 hover:underline"
                                            >
                                                Completar datos
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Navegación Principal - Diseño moderno, estilizado y con espacio respirable */}
                <nav className="flex-1 p-3.5 space-y-1 mt-1">
                    <Link
                        href="/inicio"
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            pathname === "/inicio"
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <Search className={`w-4 h-4 ${pathname === "/inicio" ? "text-teal-700" : "text-slate-400"}`} />
                        <span>Buscar Vacantes</span>
                    </Link>

                    <Link
                        href="/mis-postulaciones"
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            pathname === "/mis-postulaciones" || pathname?.startsWith("/mis-postulaciones/")
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <FileText
                            className={`w-4 h-4 ${
                                pathname?.startsWith("/mis-postulaciones") ? "text-teal-700" : "text-slate-400"
                            }`}
                        />
                        <span>Mis Postulaciones</span>
                    </Link>

                    <Link
                        href="/comunidad"
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            pathname === "/comunidad" || pathname?.startsWith("/comunidad/")
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <Users className={`w-4 h-4 ${pathname?.startsWith("/comunidad") ? "text-teal-700" : "text-slate-400"}`} />
                        <span>Comunidad</span>
                    </Link>

                    {/* Mensajes: Abre el dock flotante estilo LinkedIn y da opción de bandeja */}
                    <button
                        type="button"
                        onClick={abrirMensajeriaFlotante}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
                            pathname?.startsWith("/mensajes")
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <div className="flex items-center gap-3">
                            <MessageSquare
                                className={`w-4 h-4 ${
                                    pathname?.startsWith("/mensajes") ? "text-teal-700" : "text-slate-400 group-hover:text-teal-700"
                                }`}
                            />
                            <span>Mensajes</span>
                        </div>
                        <span className="text-[10px] text-teal-700 bg-teal-50 border border-teal-200/60 px-1.5 py-0.2 rounded-md font-bold group-hover:bg-teal-700 group-hover:text-white transition-colors">
                            Chat
                        </span>
                    </button>

                    <Link
                        href="/perfil"
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            pathname === "/perfil" || (pathname?.startsWith("/perfil") && !pathname?.startsWith("/perfil/editar"))
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <User className={`w-4 h-4 ${pathname?.startsWith("/perfil") ? "text-teal-700" : "text-slate-400"}`} />
                        <span>Mi Perfil</span>
                    </Link>

                    <Link
                        href="/configuracion"
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            pathname === "/configuracion"
                                ? "text-teal-900 bg-teal-50 border-r-3 border-teal-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                        <Settings className={`w-4 h-4 ${pathname === "/configuracion" ? "text-teal-700" : "text-slate-400"}`} />
                        <span>Configuración</span>
                    </Link>
                </nav>

                {/* Cerrar Sesión */}
                <div className="p-3.5 border-t border-slate-100">
                    <button
                        onClick={() => setModalSalir(true)}
                        className="w-full flex items-center justify-center gap-2 p-2.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl font-semibold transition-colors"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>Cerrar sesión</span>
                    </button>
                </div>
            </aside>

            {/* MODAL DE CONFIRMACIÓN PARA CERRAR SESIÓN */}
            {mounted &&
                modalSalir &&
                typeof document !== "undefined" &&
                createPortal(
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in">
                        <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center shadow-2xl animate-in zoom-in-95 duration-150 border border-slate-100">
                            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
                                <LogOut className="w-6 h-6" />
                            </div>
                            <h3 className="text-base font-bold text-slate-900 mb-1.5">¿Cerrar sesión?</h3>
                            <p className="text-xs text-slate-500 mb-5">
                                Tendrás que volver a ingresar tus credenciales para acceder a tu cuenta de estudiante.
                            </p>
                            <div className="flex gap-2.5">
                                <button
                                    onClick={() => setModalSalir(false)}
                                    className="flex-1 px-4 py-2.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={() => logoutAction()}
                                    className="flex-1 px-4 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors"
                                >
                                    Sí, salir
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}