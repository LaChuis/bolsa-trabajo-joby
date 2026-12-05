"use client";

import React, { useState } from "react";
import { enviarInvitacionConversarAction } from "@/actions/chat/solicitudes";
import { MessageSquare, Send, AlertCircle, CheckCircle2, Loader2, X, ShieldAlert } from "lucide-react";

interface ModalInvitarConversarProps {
    isOpen: boolean;
    onClose: () => void;
    candidatoNombre: string;
    postulacionId?: number;
    vacanteId?: number;
    vacanteTitulo?: string;
    estudiantePerfilId?: number;
    contexto: "POSTULACION" | "PROPUESTA_DIRECTA";
    onInvitacionEnviada?: () => void;
}

export function ModalInvitarConversar({
    isOpen,
    onClose,
    candidatoNombre,
    postulacionId,
    vacanteId,
    vacanteTitulo,
    estudiantePerfilId,
    contexto,
    onInvitacionEnviada
}: ModalInvitarConversarProps) {
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [exito, setExito] = useState(false);

    if (!isOpen) return null;

    const caracteresRestantes = 300 - mensaje.length;

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);

        const limpio = mensaje.trim();
        if (limpio.length < 5) {
            setError("Por favor redacta un mensaje de al menos 5 caracteres.");
            return;
        }

        if (limpio.length > 300) {
            setError("El mensaje no puede superar los 300 caracteres.");
            return;
        }

        const URL_REGEX = /(https?:\/\/|www\.|\.com|\.org|\.net|\.edu)/i;
        if (URL_REGEX.test(limpio)) {
            setError("Por motivos de seguridad, la invitación inicial no puede incluir enlaces web ni correos externos.");
            return;
        }

        setEnviando(true);
        try {
            const res = await enviarInvitacionConversarAction({
                contexto,
                mensaje: limpio,
                postulacionId,
                vacanteId,
                estudiantePerfilId
            });

            if (res.success) {
                setExito(true);
                if (onInvitacionEnviada) onInvitacionEnviada();
                setTimeout(() => {
                    setExito(false);
                    setMensaje("");
                    onClose();
                }, 1800);
            } else {
                setError(res.error || "No se pudo enviar la invitación.");
            }
        } catch (err) {
            setError("Ocurrió un error inesperado al procesar la invitación.");
        } finally {
            setEnviando(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                
                {/* Cabecera */}
                <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-violet-50/70 to-white">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
                            <MessageSquare className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900 text-base">Iniciar Conversación</h3>
                            <p className="text-xs text-gray-500 truncate max-w-[240px]">Con {candidatoNombre}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {exito ? (
                    <div className="p-8 text-center flex flex-col items-center">
                        <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                            <CheckCircle2 className="w-8 h-8" />
                        </div>
                        <h4 className="font-bold text-gray-900 text-lg">¡Invitación Enviada!</h4>
                        <p className="text-xs text-gray-500 mt-1 max-w-xs">
                            El estudiante recibirá tu mensaje y podrá aceptar para abrir el chat bilateral.
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        {vacanteTitulo && (
                            <div className="p-3 bg-violet-50/50 rounded-2xl border border-violet-100/60 text-xs text-violet-900 flex items-center justify-between">
                                <span className="font-semibold text-violet-700">Vacante de referencia:</span>
                                <span className="font-bold truncate ml-2 max-w-[180px]">{vacanteTitulo}</span>
                            </div>
                        )}

                        {error && (
                            <div className="p-3.5 bg-red-50 text-red-700 rounded-2xl text-xs flex items-center gap-2 border border-red-100">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div>
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="text-xs font-bold text-gray-700 uppercase">
                                    Mensaje de Invitación *
                                </label>
                                <span className={`text-[11px] font-medium ${caracteresRestantes < 30 ? "text-amber-600 font-bold" : "text-gray-400"}`}>
                                    {caracteresRestantes} caracteres
                                </span>
                            </div>

                            <textarea
                                value={mensaje}
                                onChange={(e) => setMensaje(e.target.value)}
                                placeholder="Hola, nos gustaría conocerte mejor para platicar sobre la vacante y resolver dudas de tu postulación..."
                                rows={4}
                                maxLength={300}
                                className="w-full px-4 py-3 text-sm rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500 font-medium resize-none"
                                required
                            />
                        </div>

                        {/* Avisos de consentimiento y privacidad */}
                        <div className="bg-gray-50 rounded-2xl p-3.5 space-y-1.5 border border-gray-100 text-[11px] text-gray-500">
                            <p className="flex items-center gap-1.5 font-semibold text-gray-700">
                                <ShieldAlert className="w-3.5 h-3.5 text-violet-600" />
                                Política de consentimiento Joby:
                            </p>
                            <ul className="list-disc list-inside space-y-1 text-gray-500 ml-1">
                                <li>La invitación expira automáticamente en 14 días naturales.</li>
                                <li>El chat bilateral se activará únicamente si el alumno acepta.</li>
                                <li>No incluye acceso a documentos confidenciales sin permiso explícito adicional.</li>
                            </ul>
                        </div>

                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={enviando || mensaje.trim().length < 5}
                                className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-violet-200 disabled:opacity-50 flex items-center justify-center gap-1.5"
                            >
                                {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                {enviando ? "Enviando..." : "Enviar Invitación"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
