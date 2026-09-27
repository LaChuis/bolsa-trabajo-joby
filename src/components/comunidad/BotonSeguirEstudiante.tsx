"use client";

import { useState } from "react";
import { UserPlus, UserCheck, Clock, Check, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
    enviarSolicitudSeguimientoAction,
    responderSolicitudSeguimientoAction,
    cancelarSolicitudSeguimientoAction,
} from "@/actions/comunidad/solicitudesSeguimiento";
import { establecerSeguimientoAction } from "@/actions/comunidad/seguimientos";

interface BotonSeguirEstudianteProps {
    destinoPerfilId: number;
    siguiendoInicial: boolean;
    solicitudEnviadaInicial: boolean;
    solicitudRecibidaInicial: boolean;
    solicitudIdInicial: number | null;
    conteoSeguidoresInicial: number;
    nombrePersona?: string;
}

type EstadoBoton =
    | { tipo: "NO_SIGUIENDO" }
    | { tipo: "SOLICITUD_ENVIADA"; solicitudId: number | null }
    | { tipo: "SOLICITUD_RECIBIDA"; solicitudId: number | null }
    | { tipo: "SIGUIENDO" };

export default function BotonSeguirEstudiante({
    destinoPerfilId,
    siguiendoInicial,
    solicitudEnviadaInicial,
    solicitudRecibidaInicial,
    solicitudIdInicial,
    conteoSeguidoresInicial,
    nombrePersona,
}: BotonSeguirEstudianteProps) {
    const estadoInicial: EstadoBoton = siguiendoInicial
        ? { tipo: "SIGUIENDO" }
        : solicitudEnviadaInicial
        ? { tipo: "SOLICITUD_ENVIADA", solicitudId: solicitudIdInicial }
        : solicitudRecibidaInicial
        ? { tipo: "SOLICITUD_RECIBIDA", solicitudId: solicitudIdInicial }
        : { tipo: "NO_SIGUIENDO" };

    const [estado, setEstado] = useState<EstadoBoton>(estadoInicial);
    const [conteo, setConteo] = useState(conteoSeguidoresInicial);
    const [cargando, setCargando] = useState(false);
    const [mostrarAccionesRecibida, setMostrarAccionesRecibida] = useState(false);

    const handleEnviar = async () => {
        setCargando(true);
        const res = await enviarSolicitudSeguimientoAction({ receptorPerfilId: destinoPerfilId });
        setCargando(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setEstado({ tipo: "SOLICITUD_ENVIADA", solicitudId: res.solicitudId ?? null });
        toast.success(`Solicitud enviada a ${nombrePersona || "este perfil"}.`);
    };

    const handleCancelar = async () => {
        if (estado.tipo !== "SOLICITUD_ENVIADA" || !estado.solicitudId) return;
        setCargando(true);
        const res = await cancelarSolicitudSeguimientoAction({ solicitudId: estado.solicitudId });
        setCargando(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setEstado({ tipo: "NO_SIGUIENDO" });
        toast.success("Solicitud cancelada.");
    };

    const handleAceptar = async () => {
        if (estado.tipo !== "SOLICITUD_RECIBIDA" || !estado.solicitudId) return;
        setCargando(true);
        const res = await responderSolicitudSeguimientoAction({
            solicitudId: estado.solicitudId,
            aceptar: true,
        });
        setCargando(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setConteo(prev => prev + 1);
        setEstado({ tipo: "SIGUIENDO" });
        setMostrarAccionesRecibida(false);
        toast.success(`Ahora sigues a ${nombrePersona || "este perfil"}.`);
    };

    const handleRechazar = async () => {
        if (estado.tipo !== "SOLICITUD_RECIBIDA" || !estado.solicitudId) return;
        setCargando(true);
        const res = await responderSolicitudSeguimientoAction({
            solicitudId: estado.solicitudId,
            aceptar: false,
        });
        setCargando(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setEstado({ tipo: "NO_SIGUIENDO" });
        setMostrarAccionesRecibida(false);
        toast.success("Solicitud rechazada.");
    };

    const handleDejarDeSeguir = async () => {
        setCargando(true);
        const res = await establecerSeguimientoAction({ destinoPerfilId, seguir: false });
        setCargando(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setConteo(prev => Math.max(0, prev - 1));
        setEstado({ tipo: "NO_SIGUIENDO" });
        toast.success(`Has dejado de seguir a ${nombrePersona || "este perfil"}.`);
    };

    if (estado.tipo === "SOLICITUD_RECIBIDA" && !mostrarAccionesRecibida) {
        return (
            <div className="inline-flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setMostrarAccionesRecibida(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-sm font-semibold hover:bg-amber-100 transition-all"
                >
                    <Clock className="w-4 h-4" />
                    Solicitud pendiente
                </button>
                <span className="text-xs text-stone-500 font-medium px-2 py-1 bg-stone-100 rounded-lg">
                    {conteo} {conteo === 1 ? "seguidor" : "seguidores"}
                </span>
            </div>
        );
    }

    if (estado.tipo === "SOLICITUD_RECIBIDA" && mostrarAccionesRecibida) {
        return (
            <div className="inline-flex flex-col gap-2 p-3 bg-amber-50/60 border border-amber-200 rounded-2xl">
                <p className="text-xs font-semibold text-amber-900">
                    {nombrePersona || "Este perfil"} quiere seguirte
                </p>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleAceptar}
                        disabled={cargando}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors"
                    >
                        {cargando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        Aceptar
                    </button>
                    <button
                        type="button"
                        onClick={handleRechazar}
                        disabled={cargando}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-700 text-xs font-bold rounded-xl transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                        Rechazar
                    </button>
                </div>
                <span className="text-xs text-stone-500 font-medium">
                    {conteo} {conteo === 1 ? "seguidor" : "seguidores"}
                </span>
            </div>
        );
    }

    if (estado.tipo === "SOLICITUD_ENVIADA") {
        return (
            <div className="inline-flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleCancelar}
                    disabled={cargando}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-stone-100 text-stone-700 border border-stone-200 rounded-xl text-sm font-semibold hover:bg-stone-200 transition-all"
                    title="Click para cancelar la solicitud"
                >
                    {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                    Pendiente
                </button>
                <span className="text-xs text-stone-500 font-medium px-2 py-1 bg-stone-100 rounded-lg">
                    {conteo} {conteo === 1 ? "seguidor" : "seguidores"}
                </span>
            </div>
        );
    }

    if (estado.tipo === "SIGUIENDO") {
        return (
            <div className="inline-flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleDejarDeSeguir}
                    disabled={cargando}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-teal-50 text-teal-700 border border-teal-200 rounded-xl text-sm font-semibold hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-all group"
                >
                    {cargando ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <>
                            <UserCheck className="w-4 h-4 group-hover:hidden" />
                            <span className="group-hover:hidden">Siguiendo</span>
                            <span className="hidden group-hover:inline">Dejar de seguir</span>
                        </>
                    )}
                </button>
                <span className="text-xs text-stone-500 font-medium px-2 py-1 bg-stone-100 rounded-lg">
                    {conteo} {conteo === 1 ? "seguidor" : "seguidores"}
                </span>
            </div>
        );
    }

    return (
        <div className="inline-flex items-center gap-2">
            <button
                type="button"
                onClick={handleEnviar}
                disabled={cargando}
                className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95"
            >
                {cargando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                    <>
                        <UserPlus className="w-4 h-4" />
                        <span>Enviar solicitud</span>
                    </>
                )}
            </button>
            <span className="text-xs text-stone-500 font-medium px-2 py-1 bg-stone-100 rounded-lg">
                {conteo} {conteo === 1 ? "seguidor" : "seguidores"}
            </span>
        </div>
    );
}
