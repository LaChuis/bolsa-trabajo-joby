"use client";

import { useState } from "react";
import {
    activarPerfilMentorAction,
    solicitarMentoriaAction,
    responderSolicitudMentoriaAction
} from "@/actions/comunidad/mentorias";
import {
    Users,
    GraduationCap,
    Sparkles,
    Send,
    CheckCircle2,
    XCircle,
    MessageCircle,
    Calendar,
    Search,
    BookOpen,
    HelpCircle,
    Settings
} from "lucide-react";
import Link from "next/link";

interface Props {
    mentoresIniciales: any[];
    solicitudesEnviadasIniciales: any[];
    solicitudesRecibidasIniciales: any[];
    miPerfilMentorInicial: any;
    usuarioId?: number;
    estudianteId?: number;
}

export default function MentoriasClient({
    mentoresIniciales,
    solicitudesEnviadasIniciales,
    solicitudesRecibidasIniciales,
    miPerfilMentorInicial,
    usuarioId,
    estudianteId
}: Props) {
    const [tab, setTab] = useState<"DIRECTORIO" | "SOLICITUDES" | "PANEL">("DIRECTORIO");
    const [mentores, setMentores] = useState<any[]>(mentoresIniciales);
    const [solicitudesEnviadas, setSolicitudesEnviadas] = useState<any[]>(solicitudesEnviadasIniciales);
    const [solicitudesRecibidas, setSolicitudesRecibidas] = useState<any[]>(solicitudesRecibidasIniciales);
    const [miPerfilMentor, setMiPerfilMentor] = useState<any>(miPerfilMentorInicial);

    // Búsqueda
    const [filtroArea, setFiltroArea] = useState("");

    // Modal Solicitar Mentoría
    const [mentorSeleccionado, setMentorSeleccionado] = useState<any | null>(null);
    const [tema, setTema] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [fechaPropuesta, setFechaPropuesta] = useState("");
    const [enviandoSolicitud, setEnviandoSolicitud] = useState(false);
    const [modalError, setModalError] = useState<string | null>(null);
    const [modalExito, setModalExito] = useState<string | null>(null);

    // Configurar Perfil de Mentor
    const [areasInput, setAreasInput] = useState(miPerfilMentor?.areasExpertise?.join(", ") || "Desarrollo Web, Entrevistas");
    const [bioMentoria, setBioMentoria] = useState(miPerfilMentor?.bioMentoria || "");
    const [maxSesiones, setMaxSesiones] = useState(miPerfilMentor?.maxSesionesSemana || 3);
    const [estatusMentor, setEstatusMentor] = useState(miPerfilMentor?.estatus || "DISPONIBLE");
    const [guardandoMentor, setGuardandoMentor] = useState(false);
    const [mentorMsg, setMentorMsg] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

    // Respuesta a Solicitud
    const [feedbackRespuesta, setFeedbackRespuesta] = useState("");
    const [solicitudParaResponder, setSolicitudParaResponder] = useState<any | null>(null);
    const [respondiendo, setRespondiendo] = useState(false);

    const mentoresFiltrados = mentores.filter((m) => {
        if (!filtroArea.trim()) return true;
        const q = filtroArea.toLowerCase();
        const coincideCarrera = m.estudiante?.carrera?.nombre?.toLowerCase().includes(q);
        const coincideArea = m.areasExpertise?.some((a: string) => a.toLowerCase().includes(q));
        const coincideNombre = `${m.estudiante?.nombre} ${m.estudiante?.apellidoPaterno}`.toLowerCase().includes(q);
        return coincideCarrera || coincideArea || coincideNombre;
    });

    const handleEnviarSolicitud = async (e: React.FormEvent) => {
        e.preventDefault();
        setModalError(null);
        setModalExito(null);

        if (!mentorSeleccionado) return;
        setEnviandoSolicitud(true);

        try {
            const res = await solicitarMentoriaAction({
                mentorId: mentorSeleccionado.id,
                tema,
                mensaje,
                fechaPropuesta: fechaPropuesta || undefined
            });

            if (!res.success) {
                setModalError(res.error || "No fue posible enviar la solicitud.");
            } else {
                setModalExito(res.mensaje || "¡Solicitud enviada con éxito!");
                setSolicitudesEnviadas([
                    {
                        id: res.solicitudId || Date.now(),
                        tema,
                        mensaje,
                        estatus: "PENDIENTE",
                        createdAt: new Date().toISOString(),
                        mentor: {
                            estudiante: mentorSeleccionado.estudiante
                        }
                    },
                    ...solicitudesEnviadas
                ]);
                setTimeout(() => {
                    setMentorSeleccionado(null);
                    setTema("");
                    setMensaje("");
                    setFechaPropuesta("");
                    setModalExito(null);
                }, 1500);
            }
        } catch (err: any) {
            setModalError(err.message || "Error al conectar con el servidor.");
        } finally {
            setEnviandoSolicitud(false);
        }
    };

    const handleGuardarPerfilMentor = async (e: React.FormEvent) => {
        e.preventDefault();
        setMentorMsg(null);
        setGuardandoMentor(true);

        try {
            const areas = areasInput.split(",").map((a: string) => a.trim()).filter(Boolean);
            const res = await activarPerfilMentorAction({
                areasExpertise: areas,
                bioMentoria,
                maxSesionesSemana: Number(maxSesiones),
                estatus: estatusMentor
            });

            if (!res.success) {
                setMentorMsg({ tipo: "err", texto: res.error || "Error al actualizar perfil de mentor." });
            } else {
                setMentorMsg({ tipo: "ok", texto: res.mensaje || "Perfil de mentor guardado." });
                setMiPerfilMentor(res.perfilMentor);
            }
        } catch (err: any) {
            setMentorMsg({ tipo: "err", texto: err.message || "Error de conexión." });
        } finally {
            setGuardandoMentor(false);
        }
    };

    const handleResponderSolicitud = async (solicitudId: number, respuesta: "ACEPTAR" | "RECHAZAR") => {
        setRespondiendo(true);
        try {
            const res = await responderSolicitudMentoriaAction({
                solicitudId,
                respuesta,
                feedbackMentor: feedbackRespuesta
            });

            if (res.success) {
                setSolicitudesRecibidas((prev) =>
                    prev.map((s) =>
                        s.id === solicitudId
                            ? { ...s, estatus: respuesta === "ACEPTAR" ? "ACEPTADA" : "RECHAZADA" }
                            : s
                    )
                );
                setSolicitudParaResponder(null);
                setFeedbackRespuesta("");
                alert(res.mensaje);
            } else {
                alert(res.error || "Error al responder.");
            }
        } catch (err: any) {
            alert(err.message || "Error al responder.");
        } finally {
            setRespondiendo(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header del Módulo de Mentorías */}
            <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-stone-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-3">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold backdrop-blur-sm border border-teal-500/30">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Acompañamiento Académico y Profesional</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                            Mentorías Universitarias Joby
                        </h1>
                        <p className="text-stone-300 text-sm max-w-2xl leading-relaxed">
                            Aprende de compañeros de cuatrimestres avanzados y egresados de la UT Chetumal que ya realizaron estadías, proyectos integradores o entrevistas laborales.
                        </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                        <button
                            onClick={() => setTab("PANEL")}
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-2xl border border-white/20 transition-all backdrop-blur-sm"
                        >
                            <Settings className="w-4 h-4 text-teal-400" />
                            <span>{miPerfilMentor ? "Mi Rol de Mentor" : "Registrarme como Mentor"}</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Pestañas de Navegación */}
            <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
                <button
                    onClick={() => setTab("DIRECTORIO")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                        tab === "DIRECTORIO"
                            ? "bg-teal-700 text-white shadow-xs"
                            : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                    }`}
                >
                    <Search className="w-4 h-4" />
                    <span>Buscar Mentores ({mentores.length})</span>
                </button>

                <button
                    onClick={() => setTab("SOLICITUDES")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                        tab === "SOLICITUDES"
                            ? "bg-teal-700 text-white shadow-xs"
                            : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                    }`}
                >
                    <Calendar className="w-4 h-4" />
                    <span>Mis Solicitudes ({solicitudesEnviadas.length})</span>
                </button>

                <button
                    onClick={() => setTab("PANEL")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                        tab === "PANEL"
                            ? "bg-teal-700 text-white shadow-xs"
                            : "text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                    }`}
                >
                    <Users className="w-4 h-4" />
                    <span>Mi Panel de Orientador</span>
                    {solicitudesRecibidas.filter((s) => s.estatus === "PENDIENTE").length > 0 && (
                        <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                            {solicitudesRecibidas.filter((s) => s.estatus === "PENDIENTE").length}
                        </span>
                    )}
                </button>
            </div>

            {/* TAB 1: DIRECTORIO DE MENTORES */}
            {tab === "DIRECTORIO" && (
                <div className="space-y-6">
                    {/* Buscador */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={filtroArea}
                                onChange={(e) => setFiltroArea(e.target.value)}
                                placeholder="Filtrar por carrera, área (ej: React, Entrevistas, Estadías) o nombre..."
                                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                            />
                        </div>
                    </div>

                    {/* Grid de Mentores */}
                    {mentoresFiltrados.length === 0 ? (
                        <div className="text-center py-16 bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-800 p-6">
                            <Users className="w-10 h-10 text-stone-400 mx-auto mb-2" />
                            <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
                                No se encontraron mentores con esos criterios.
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                                Intenta buscar por otra área o registra tu perfil de orientador para apoyar a tus compañeros.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {mentoresFiltrados.map((m) => {
                                const esYo = m.estudianteId === estudianteId;
                                return (
                                    <div
                                        key={m.id}
                                        className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-stone-200/80 dark:border-stone-800 shadow-xs hover:border-teal-500/40 transition-all flex flex-col justify-between gap-4"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-start gap-3.5">
                                                <div className="w-12 h-12 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200 font-extrabold text-base flex items-center justify-center shrink-0 border border-teal-200 dark:border-teal-800 overflow-hidden">
                                                    {m.estudiante?.foto_perfil_url ? (
                                                        <img
                                                            src={m.estudiante.foto_perfil_url}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <span>{m.estudiante?.nombre?.[0] || "M"}</span>
                                                    )}
                                                </div>

                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                                                            {m.estudiante?.nombre} {m.estudiante?.apellidoPaterno}
                                                        </h3>
                                                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                                                            {m.estudiante?.estatus_academico === "EGRESADO" ? "Egresado UTCH" : "Estudiante Avanzado"}
                                                        </span>
                                                    </div>

                                                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                                                        {m.estudiante?.carrera?.nombre}
                                                    </p>
                                                </div>
                                            </div>

                                            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                                                {m.bioMentoria}
                                            </p>

                                            {/* Áreas de Especialidad */}
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {m.areasExpertise?.map((area: string, i: number) => (
                                                    <span
                                                        key={i}
                                                        className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                                                    >
                                                        {area}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-stone-100 dark:border-stone-800/60 flex items-center justify-between gap-3">
                                            <span className="text-[11px] text-stone-400">
                                                Hasta {m.maxSesionesSemana} sesiones/semana
                                            </span>

                                            {esYo ? (
                                                <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                                                    (Tu propio perfil)
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => setMentorSeleccionado(m)}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                                >
                                                    <MessageCircle className="w-3.5 h-3.5" />
                                                    <span>Solicitar Orientación</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: MIS SOLICITUDES ENVIADAS */}
            {tab === "SOLICITUDES" && (
                <div className="space-y-4">
                    {solicitudesEnviadas.length === 0 ? (
                        <div className="text-center py-16 bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-800 p-6">
                            <Calendar className="w-10 h-10 text-stone-400 mx-auto mb-2" />
                            <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
                                No tienes solicitudes de mentoría enviadas.
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                                Explora el directorio para conectar con un orientador en el área que necesites.
                            </p>
                        </div>
                    ) : (
                        solicitudesEnviadas.map((s) => (
                            <div
                                key={s.id}
                                className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                                            {s.tema}
                                        </h4>
                                        <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                s.estatus === "ACEPTADA"
                                                    ? "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                                                    : s.estatus === "RECHAZADA"
                                                    ? "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                                                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                            }`}
                                        >
                                            {s.estatus}
                                        </span>
                                    </div>
                                    <p className="text-xs text-stone-500 dark:text-stone-400">
                                        Mentor: {s.mentor?.estudiante?.nombre} {s.mentor?.estudiante?.apellidoPaterno} &middot; Enviada el {new Date(s.createdAt).toLocaleDateString("es-MX")}
                                    </p>
                                    <p className="text-xs text-stone-700 dark:text-stone-300 italic">
                                        &ldquo;{s.mensaje}&rdquo;
                                    </p>
                                </div>

                                {s.estatus === "ACEPTADA" && (
                                    <Link
                                        href="/mensajes"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors shrink-0 shadow-xs"
                                    >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                        <span>Ir al Chat de Mentoría</span>
                                    </Link>
                                )}
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* TAB 3: MI PANEL DE MENTOR / ORIENTADOR */}
            {tab === "PANEL" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Configuración del Perfil de Mentor */}
                    <div className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                            <Settings className="w-4 h-4 text-teal-600" />
                            <span>Configuración de Orientador</span>
                        </h3>

                        {mentorMsg && (
                            <div
                                className={`p-3 rounded-xl text-xs ${
                                    mentorMsg.tipo === "ok"
                                        ? "bg-teal-50 text-teal-800 border border-teal-200"
                                        : "bg-red-50 text-red-800 border border-red-200"
                                }`}
                            >
                                {mentorMsg.texto}
                            </div>
                        )}

                        <form onSubmit={handleGuardarPerfilMentor} className="space-y-3.5">
                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Áreas o Especialidades (separadas por coma)
                                </label>
                                <input
                                    type="text"
                                    value={areasInput}
                                    onChange={(e) => setAreasInput(e.target.value)}
                                    placeholder="Ej: React, Python, Entrevistas, Estadías"
                                    className="w-full text-xs p-2.5 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Presentación como Mentor
                                </label>
                                <textarea
                                    value={bioMentoria}
                                    onChange={(e) => setBioMentoria(e.target.value)}
                                    rows={4}
                                    placeholder="Cuéntales a tus compañeros en qué puedes orientarlos, qué experiencia tienes y cómo puedes ayudarlos..."
                                    className="w-full text-xs p-2.5 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                        Sesiones/Semana
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={10}
                                        value={maxSesiones}
                                        onChange={(e) => setMaxSesiones(Number(e.target.value))}
                                        className="w-full text-xs p-2 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                        Estatus
                                    </label>
                                    <select
                                        value={estatusMentor}
                                        onChange={(e) => setEstatusMentor(e.target.value as any)}
                                        className="w-full text-xs p-2 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                    >
                                        <option value="DISPONIBLE">Disponible</option>
                                        <option value="PAUSADA">Pausado</option>
                                        <option value="INACTIVA">Inactivo</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={guardandoMentor}
                                className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors"
                            >
                                {guardandoMentor ? "Guardando..." : "Guardar Disponibilidad"}
                            </button>
                        </form>
                    </div>

                    {/* Solicitudes Recibidas de Alumnos */}
                    <div className="md:col-span-2 space-y-4">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center justify-between">
                            <span>Solicitudes Recibidas de Orientación</span>
                            <span className="text-xs font-normal text-stone-500">
                                {solicitudesRecibidas.length} total
                            </span>
                        </h3>

                        {solicitudesRecibidas.length === 0 ? (
                            <div className="text-center py-12 bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-800 p-6">
                                <p className="text-xs text-stone-500">
                                    Aún no has recibido solicitudes de orientación. Asegúrate de tener tu perfil en estatus &ldquo;Disponible&rdquo;.
                                </p>
                            </div>
                        ) : (
                            solicitudesRecibidas.map((s) => (
                                <div
                                    key={s.id}
                                    className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-stone-200 dark:border-stone-800 shadow-xs space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                                                {s.solicitantePerfil?.estudiante?.nombre} {s.solicitantePerfil?.estudiante?.apellidoPaterno}
                                            </h4>
                                            <p className="text-xs text-stone-500">
                                                {s.solicitantePerfil?.estudiante?.carrera?.nombre} &middot; Tema: <strong>{s.tema}</strong>
                                            </p>
                                        </div>

                                        <span
                                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                                s.estatus === "ACEPTADA"
                                                    ? "bg-teal-100 text-teal-800"
                                                    : s.estatus === "RECHAZADA"
                                                    ? "bg-red-100 text-red-800"
                                                    : "bg-amber-100 text-amber-800"
                                            }`}
                                        >
                                            {s.estatus}
                                        </span>
                                    </div>

                                    <p className="text-xs text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/60 p-3 rounded-xl italic">
                                        &ldquo;{s.mensaje}&rdquo;
                                    </p>

                                    {s.estatus === "PENDIENTE" && (
                                        <div className="flex items-center gap-2 pt-1">
                                            <button
                                                onClick={() => handleResponderSolicitud(s.id, "ACEPTAR")}
                                                disabled={respondiendo}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Aceptar y Abrir Chat</span>
                                            </button>

                                            <button
                                                onClick={() => handleResponderSolicitud(s.id, "RECHAZAR")}
                                                disabled={respondiendo}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 text-xs font-bold rounded-xl transition-colors"
                                            >
                                                <XCircle className="w-3.5 h-3.5" />
                                                <span>Declinar</span>
                                            </button>
                                        </div>
                                    )}

                                    {s.estatus === "ACEPTADA" && (
                                        <Link
                                            href="/mensajes"
                                            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline"
                                        >
                                            <MessageCircle className="w-3.5 h-3.5" />
                                            <span>Ir a la conversación</span>
                                        </Link>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* MODAL PARA SOLICITAR MENTORÍA */}
            {mentorSeleccionado && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4">
                        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                                Solicitar Orientación a {mentorSeleccionado.estudiante?.nombre}
                            </h3>
                            <button
                                onClick={() => setMentorSeleccionado(null)}
                                className="text-stone-400 hover:text-stone-600 p-1"
                            >
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        {modalError && (
                            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-700 dark:text-red-300">
                                {modalError}
                            </div>
                        )}

                        {modalExito && (
                            <div className="p-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 rounded-xl text-xs text-teal-700 dark:text-teal-300">
                                {modalExito}
                            </div>
                        )}

                        <form onSubmit={handleEnviarSolicitud} className="space-y-3.5">
                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Tema o Consulta Principal *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={tema}
                                    onChange={(e) => setTema(e.target.value)}
                                    placeholder="Ej: Dudas sobre estadías en Cancún, revisión de portafolio web"
                                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Mensaje de Presentación * (10 a 400 caracteres)
                                </label>
                                <textarea
                                    required
                                    rows={3}
                                    value={mensaje}
                                    onChange={(e) => setMensaje(e.target.value)}
                                    placeholder="Preséntate amablemente y explica qué tipo de acompañamiento te gustaría recibir..."
                                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Fecha o Turno Sugerido (Opcional)
                                </label>
                                <input
                                    type="date"
                                    value={fechaPropuesta}
                                    onChange={(e) => setFechaPropuesta(e.target.value)}
                                    className="w-full text-xs p-2.5 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div className="p-3 bg-teal-50 dark:bg-teal-950/40 rounded-xl border border-teal-100 dark:border-teal-900/40 text-[11px] text-teal-800 dark:text-teal-300">
                                <strong>Axioma de Privacidad:</strong> Enviar o aceptar esta solicitud habilita una conversación con contexto de mentoría, pero <strong>no</strong> expone tus documentos privados ni altera tus postulaciones laborales.
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setMentorSeleccionado(null)}
                                    className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 rounded-xl"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={enviandoSolicitud || !tema.trim() || !mensaje.trim()}
                                    className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                >
                                    {enviandoSolicitud ? "Enviando..." : "Enviar Solicitud"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
