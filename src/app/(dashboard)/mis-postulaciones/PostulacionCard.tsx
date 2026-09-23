"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { 
    Clock, 
    Building2, 
    Calendar, 
    ChevronRight, 
    FileText,
    Trash2,
    Loader2,
    RotateCcw,
    CheckCircle2,
    AlertCircle,
    Info
} from "lucide-react";
import { cn } from "@/lib/utils";
import { clasesBadgeEstatus, etiquetaEstatusVacante } from "@/lib/vacanteEstatus";
import { 
    cancelarPostulacionAction, 
    reactivarPostulacionAction,
    confirmarOfertaPlazaAction,
    declinarOfertaPlazaAction
} from "@/actions/postulaciones";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { encodeId } from "@/lib/utils/hash";
import ModalDetalleSnapshot from "@/components/ModalDetalleSnapshot";
import ModalPostulacion from "@/components/ModalPostulacion";
import ModalDetalleVacante from "@/components/ModalDetalleVacante";
import { EstatusPostulacion } from "@prisma/client";

interface PostulacionCardProps {
    postulacion: any;
}

export default function PostulacionCard({ postulacion }: PostulacionCardProps) {
    const router = useRouter();
    const [isPending, setIsPending] = useState(false);
    const [tiempoRestante, setTiempoRestante] = useState<number>(0);
    const [bloqueado, setBloqueado] = useState(false);
    const [showSnap, setShowSnap] = useState(false);
    const [showEdit, setShowEdit] = useState(false);
    const [showDetalleVacante, setShowDetalleVacante] = useState(false);

    useEffect(() => {
        const CINCO_MINUTOS_MS = 5 * 60 * 1000;
        const fechaLimite = postulacion.editableHasta
            ? new Date(postulacion.editableHasta).getTime()
            : new Date(postulacion.createdAt).getTime() + CINCO_MINUTOS_MS;

        const actualizarReloj = () => {
            const ahora = Date.now();
            const restante = Math.max(0, fechaLimite - ahora);

            if (restante <= 0) {
                setTiempoRestante(0);
                setBloqueado(true);
            } else {
                setTiempoRestante(restante);
                setBloqueado(postulacion.estatus !== EstatusPostulacion.ENVIADA && postulacion.estatus !== EstatusPostulacion.CANCELADA);
            }
        };

        actualizarReloj();
        const intervalo = setInterval(actualizarReloj, 1000);
        return () => clearInterval(intervalo);
    }, [postulacion.editableHasta, postulacion.createdAt, postulacion.estatus]);

    const handleCancelar = async () => {
        setIsPending(true);
        const res = await cancelarPostulacionAction(postulacion.id);
        if (res.success) {
            toast.success(res.message);
            router.refresh();
        } else {
            toast.error(res.error);
        }
        setIsPending(false);
    };

    const handleReactivar = async () => {
        setIsPending(true);
        const res = await reactivarPostulacionAction(postulacion.id);
        if (res.success) {
            toast.success(res.message);
            router.refresh();
        } else {
            toast.error(res.error);
        }
        setIsPending(false);
    };

    const asignacion = postulacion.asignacionPlaza;
    const ahoraMs = Date.now();
    const tieneOfertaPendiente = asignacion && asignacion.estatus === "RESERVADA" && new Date(asignacion.expiraAt).getTime() > ahoraMs;
    const tienePlazaConfirmada = asignacion && asignacion.estatus === "CONFIRMADA";
    const tienePlazaDeclinada = asignacion && asignacion.estatus === "DECLINADA";
    const tienePlazaVencida = asignacion && (asignacion.estatus === "VENCIDA" || (asignacion.estatus === "RESERVADA" && new Date(asignacion.expiraAt).getTime() <= ahoraMs));

    const handleConfirmarPlaza = async () => {
        if (!asignacion) return;
        setIsPending(true);
        const res = await confirmarOfertaPlazaAction({
            asignacionId: asignacion.id,
            versionEsperada: asignacion.version
        });
        if (res.success) {
            toast.success(res.message);
            router.refresh();
        } else {
            toast.error(res.error);
        }
        setIsPending(false);
    };

    const handleDeclinarPlaza = async () => {
        if (!asignacion) return;
        setIsPending(true);
        const res = await declinarOfertaPlazaAction({
            asignacionId: asignacion.id,
            versionEsperada: asignacion.version
        });
        if (res.success) {
            toast.success(res.message);
            router.refresh();
        } else {
            toast.error(res.error);
        }
        setIsPending(false);
    };

    const segundosTotales = Math.floor(tiempoRestante / 1000);
    const minutos = Math.floor(segundosTotales / 60);
    const segundos = segundosTotales % 60;
    const tiempoFormateado = `${minutos}:${segundos.toString().padStart(2, '0')}`;
    const estatusVacante = postulacion.vacante?.estatus as string | undefined;
    const vacanteNoAbierta = estatusVacante && estatusVacante !== "ABIERTA";

    // Último mensaje de auditoría o resolución pública
    const ultimoEventoConMensaje = postulacion.eventos?.find((e: any) => e.mensajePublico && e.tipo !== "CREADA");

    return (
        <div className={cn(
            "bg-white rounded-[32px] p-6 md:p-8 border shadow-sm transition-all duration-300 group",
            tieneOfertaPendiente
                ? "border-emerald-300 ring-2 ring-emerald-100 bg-white"
                : postulacion.estatus === EstatusPostulacion.CANCELADA 
                    ? "border-slate-200 bg-slate-50/40 opacity-80" 
                    : "border-slate-100 hover:shadow-xl hover:border-teal-100"
        )}>
            <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
                {/* Logo Empresa */}
                <div className="w-16 h-16 bg-slate-50 rounded-[20px] border border-slate-100 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                    {postulacion.vacante.empresa.logo_url ? (
                        <img 
                            src={postulacion.vacante.empresa.logo_url} 
                            alt={postulacion.vacante.empresa.nombre_comercial} 
                            className="w-full h-full object-cover" 
                        />
                    ) : (
                        <Building2 className="w-8 h-8 text-slate-200" />
                    )}
                </div>

                {/* Info Vacante */}
                <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border",
                            postulacion.estatus === EstatusPostulacion.ENVIADA && "bg-blue-50 text-blue-700 border-blue-200",
                            postulacion.estatus === EstatusPostulacion.VISTA && "bg-amber-50 text-amber-700 border-amber-200",
                            postulacion.estatus === EstatusPostulacion.EN_REVISION && "bg-indigo-50 text-indigo-700 border-indigo-200",
                            postulacion.estatus === EstatusPostulacion.ACEPTADA && "bg-emerald-50 text-emerald-700 border-emerald-200",
                            postulacion.estatus === EstatusPostulacion.RECHAZADA && "bg-slate-100 text-slate-600 border-slate-200",
                            postulacion.estatus === EstatusPostulacion.CANCELADA && "bg-rose-50 text-rose-700 border-rose-200"
                        )}>
                            {postulacion.estatus === EstatusPostulacion.ACEPTADA ? "SELECCIONADA" : postulacion.estatus}
                        </span>

                        {tienePlazaConfirmada && (
                            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-emerald-100 text-emerald-800 border-emerald-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Plaza Confirmada
                            </span>
                        )}

                        {tienePlazaDeclinada && (
                            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-slate-100 text-slate-600 border-slate-300">
                                Oferta Declinada
                            </span>
                        )}

                        {tienePlazaVencida && (
                            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border bg-amber-100 text-amber-800 border-amber-300">
                                Reserva Vencida
                            </span>
                        )}

                        <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg">
                            <Calendar className="w-3 h-3" />
                            Enviada el {new Date(postulacion.createdAt).toLocaleDateString()}
                        </span>

                        {vacanteNoAbierta && estatusVacante && (
                            <span className={cn("px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border", clasesBadgeEstatus(estatusVacante))}>
                                Convocatoria {etiquetaEstatusVacante(estatusVacante).toLowerCase()}
                            </span>
                        )}
                    </div>

                    <h3 className="text-xl md:text-2xl font-black text-slate-900 leading-tight truncate pr-4">
                        {postulacion.vacante.titulo}
                    </h3>
                    <p className="text-slate-500 font-bold flex items-center gap-1.5 mt-0.5">
                        {postulacion.vacante.empresa.nombre_comercial}
                    </p>

                    {/* Banner de Oferta de Plaza Reservada */}
                    {tieneOfertaPendiente && (
                        <div className="mt-4 p-4 bg-gradient-to-r from-amber-50 to-emerald-50 border-2 border-emerald-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
                            <div className="flex items-start gap-3">
                                <div className="p-2 bg-emerald-600 text-white rounded-xl shrink-0 mt-0.5">
                                    <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="font-black text-sm text-emerald-950">
                                        ¡Tienes una oferta de plaza reservada!
                                    </p>
                                    <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                                        La empresa te ha seleccionado. Tienes hasta el <span className="font-bold underline">{new Date(asignacion.expiraAt).toLocaleDateString("es-MX", { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span> para confirmar tu aceptación o declinar la plaza.
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                                <button
                                    onClick={handleConfirmarPlaza}
                                    disabled={isPending}
                                    className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5"
                                >
                                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                                    Confirmar Plaza
                                </button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <button
                                            disabled={isPending}
                                            className="flex-1 sm:flex-none px-3.5 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-bold text-xs rounded-xl transition-all"
                                        >
                                            Declinar
                                        </button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>¿Deseas declinar esta oferta de plaza?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Al declinar la oferta, la plaza se liberará inmediatamente para que la empresa pueda otorgarla a otro aspirante. Esta acción no se puede deshacer.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel disabled={isPending}>Volver</AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={handleDeclinarPlaza}
                                                className="bg-rose-600 hover:bg-rose-700 text-white"
                                                disabled={isPending}
                                            >
                                                Sí, declinar oferta
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>
                    )}

                    {/* Aviso de invitación de chat pendiente si existe */}
                    {postulacion.solicitudesContacto && postulacion.solicitudesContacto.length > 0 && (
                        <div className="mt-3 p-3 bg-violet-50/80 border border-violet-100 rounded-2xl flex items-center justify-between gap-3 text-xs text-violet-900">
                            <div className="flex items-center gap-2">
                                <Info className="w-4 h-4 text-violet-600 shrink-0" />
                                <span>La empresa te ha enviado una invitación para conversar por chat.</span>
                            </div>
                            <Link
                                href="/mensajes"
                                className="px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shrink-0 text-[11px] transition-all shadow-xs"
                            >
                                Ver Mensajes
                            </Link>
                        </div>
                    )}

                    {/* Mensaje o feedback de la empresa si existe */}
                    {ultimoEventoConMensaje && (
                        <div className="mt-3 p-3 bg-teal-50/70 border border-teal-100 rounded-2xl flex items-start gap-2.5 text-xs text-teal-900">
                            <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-black text-[11px] uppercase tracking-wider text-teal-700">Mensaje de la empresa:</p>
                                <p className="mt-0.5 leading-relaxed">{ultimoEventoConMensaje.mensajePublico}</p>
                            </div>
                        </div>
                    )}
                </div>


                {/* Bloque de Tiempo y Acciones */}
                <div className="w-full md:w-auto mt-4 md:mt-0 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-slate-100 md:pl-8 flex md:flex-col items-center md:items-end justify-between md:justify-center gap-4">
                    {!bloqueado && tiempoRestante > 0 && (
                        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl border bg-teal-50 text-teal-700 border-teal-100">
                            <Clock className="w-4 h-4 text-teal-600 animate-pulse" />
                            <span className="text-xs font-black tabular-nums tracking-tight">
                                {postulacion.estatus === EstatusPostulacion.CANCELADA ? "REACTIVABLE: " : "EDITABLE: "}
                                {tiempoFormateado}
                            </span>
                        </div>
                    )}

                    <div className="flex items-center gap-2.5">
                        <button
                            onClick={() => setShowSnap(true)}
                            className="px-4 py-2.5 bg-teal-50 text-teal-700 hover:bg-teal-600 hover:text-white font-black rounded-xl transition-all border border-teal-100 flex items-center gap-2 text-xs"
                        >
                            <FileText className="w-4 h-4" />
                            Ver mi Envío
                        </button>

                        {/* Botón de reactivar si está cancelada pero aún en gracia */}
                        {postulacion.estatus === EstatusPostulacion.CANCELADA && !bloqueado && tiempoRestante > 0 && (
                            <button
                                onClick={handleReactivar}
                                disabled={isPending}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl transition-all flex items-center gap-2 text-xs shadow-sm"
                            >
                                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                                Reactivar
                            </button>
                        )}

                        {/* Botones de edición y cancelación si está ENVIADA y en gracia */}
                        {postulacion.estatus === EstatusPostulacion.ENVIADA && !bloqueado && tiempoRestante > 0 && (
                            <>
                                <button
                                    onClick={() => setShowEdit(true)}
                                    className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white rounded-xl transition-all border border-blue-100"
                                    title="Editar Postulación"
                                >
                                    <FileText className="w-4 h-4" />
                                </button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <button
                                            disabled={isPending}
                                            className="p-2.5 bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl transition-all border border-rose-100"
                                            title="Cancelar Envío"
                                        >
                                            {isPending ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Trash2 className="w-4 h-4" />
                                            )}
                                        </button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>¿Deseas cancelar esta postulación?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Tu postulación no será enviada a la empresa. Podrás reactivarla mientras esté vigente tu período de gracia de 5 minutos.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel disabled={isPending}>Volver</AlertDialogCancel>
                                            <AlertDialogAction onClick={handleCancelar} className="bg-rose-600 hover:bg-rose-700 text-white" disabled={isPending}>
                                                Cancelar Postulación
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </>
                        )}

                        <button 
                            onClick={() => setShowDetalleVacante(true)}
                            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-teal-600 text-white font-black rounded-xl transition-all shadow-sm text-xs"
                        >
                            Detalles
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Modales de Gestión */}
            {showSnap && typeof document !== 'undefined' && createPortal(
                <ModalDetalleSnapshot 
                    postulacion={postulacion}
                    onClose={() => setShowSnap(false)}
                />,
                document.body
            )}

            {showEdit && typeof document !== 'undefined' && createPortal(
                <ModalPostulacion 
                    vacanteId={postulacion.vacanteId}
                    vacanteTitulo={postulacion.vacante.titulo}
                    empresaNombre={postulacion.vacante.empresa.nombre_comercial}
                    tieneCVPerfil={true}
                    isEdit={true}
                    onClose={() => setShowEdit(false)}
                    onSuccess={() => router.refresh()}
                />,
                document.body
            )}

            {showDetalleVacante && typeof document !== 'undefined' && createPortal(
                <ModalDetalleVacante 
                    vacante={postulacion.vacante}
                    onClose={() => setShowDetalleVacante(false)}
                />,
                document.body
            )}
        </div>
    );
}
