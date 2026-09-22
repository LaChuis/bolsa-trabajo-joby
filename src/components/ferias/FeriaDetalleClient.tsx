"use client";

import { useState } from "react";
import { inscribirseFeriaAction, registrarParticipacionEmpresaAction } from "@/actions/ferias/gestion";
import { Building2, Calendar, MapPin, Users, CheckCircle2, Briefcase, ArrowLeft, ExternalLink, Settings } from "lucide-react";
import Link from "next/link";

interface Props {
    feria: any;
    estaInscritoInicial: boolean;
    empresaParticipandoInicial: boolean;
    esEstudiante: boolean;
    esEmpresa: boolean;
}

export default function FeriaDetalleClient({
    feria,
    estaInscritoInicial,
    empresaParticipandoInicial,
    esEstudiante,
    esEmpresa
}: Props) {
    const [estaInscrito, setEstaInscrito] = useState(estaInscritoInicial);
    const [inscribiendo, setInscribiendo] = useState(false);
    
    // Empresa stand
    const [mostrarModalStand, setMostrarModalStand] = useState(false);
    const [standMensaje, setStandMensaje] = useState("");
    const [guardandoStand, setGuardandoStand] = useState(false);

    const handleInscribirse = async () => {
        setInscribiendo(true);
        try {
            const res = await inscribirseFeriaAction(feria.id);
            if (res.success) {
                setEstaInscrito(true);
            } else {
                alert(res.error || "No fue posible inscribirse.");
            }
        } catch (err: any) {
            alert(err.message || "Error al conectar.");
        } finally {
            setInscribiendo(false);
        }
    };

    const handleGuardarStand = async (e: React.FormEvent) => {
        e.preventDefault();
        setGuardandoStand(true);
        try {
            const res = await registrarParticipacionEmpresaAction({
                feriaId: feria.id,
                standMensaje
            });
            if (res.success) {
                alert(res.mensaje);
                setMostrarModalStand(false);
                window.location.reload();
            } else {
                alert(res.error || "Error al registrar stand.");
            }
        } catch (err: any) {
            alert(err.message || "Error al conectar.");
        } finally {
            setGuardandoStand(false);
        }
    };

    const fechaInicio = new Date(feria.fechaInicio);
    const fechaFin = new Date(feria.fechaFin);

    return (
        <div className="space-y-8">
            <Link
                href="/ferias"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
            >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a todas las ferias</span>
            </Link>

            {/* Cabecera de la Feria */}
            <div className="bg-gradient-to-br from-teal-800 via-teal-900 to-stone-900 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-300 bg-teal-500/20 px-3 py-1 rounded-full w-fit border border-teal-500/30">
                        {feria.estatus === "EN_CURSO" ? "🔴 En Curso Actualmente" : "📅 Próxima Feria Institucional"}
                    </span>

                    <div className="flex items-center gap-3">
                        {esEstudiante && (
                            estaInscrito ? (
                                <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-500/20 border border-teal-400/40 text-teal-300 text-xs font-bold rounded-xl backdrop-blur-sm">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>Ya estás inscrito a este evento</span>
                                </span>
                            ) : (
                                <button
                                    onClick={handleInscribirse}
                                    disabled={inscribiendo}
                                    className="px-5 py-2.5 bg-teal-500 hover:bg-teal-400 text-stone-950 text-xs font-bold rounded-xl transition-colors shadow-lg"
                                >
                                    {inscribiendo ? "Inscribiendo..." : "Inscribirme a la Feria"}
                                </button>
                            )
                        )}

                        {esEmpresa && (
                            <button
                                onClick={() => setMostrarModalStand(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 transition-colors"
                            >
                                <Settings className="w-4 h-4" />
                                <span>Configurar Stand de Empresa</span>
                            </button>
                        )}
                    </div>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black tracking-tight max-w-3xl">
                    {feria.titulo}
                </h1>

                <p className="text-stone-300 text-sm max-w-3xl leading-relaxed">
                    {feria.descripcion}
                </p>

                <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-stone-300">
                    <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-teal-400" />
                        <span>
                            {fechaInicio.toLocaleDateString("es-MX", { day: "numeric", month: "long" })} al{" "}
                            {fechaFin.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}
                        </span>
                    </div>

                    {feria.ubicacionVirtual && (
                        <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-teal-400" />
                            <span>{feria.ubicacionVirtual}</span>
                        </div>
                    )}

                    <div className="flex items-center gap-2 font-semibold">
                        <Users className="w-4 h-4 text-teal-400" />
                        <span>{feria._count?.asistentes || 0} alumnos registrados</span>
                    </div>
                </div>
            </div>

            {/* Stands Virtuales de las Empresas Participantes */}
            <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2.5">
                        <Building2 className="w-5 h-5 text-teal-600" />
                        <span>Stands Virtuales de Empresas ({feria.empresas?.length || 0})</span>
                    </h2>
                </div>

                {feria.empresas?.length === 0 ? (
                    <div className="text-center py-16 bg-white dark:bg-stone-900 rounded-3xl border border-dashed border-stone-300 dark:border-stone-800 p-6">
                        <Building2 className="w-10 h-10 text-stone-400 mx-auto mb-2" />
                        <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
                            Aún no hay empresas con stand confirmado en esta feria.
                        </p>
                        <p className="text-xs text-stone-500 mt-1">
                            Las organizaciones aprobadas están configurando sus convocatorias.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-6">
                        {feria.empresas.map((part: any) => {
                            const emp = part.empresa;
                            return (
                                <div
                                    key={part.id}
                                    className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200/80 dark:border-stone-800 shadow-xs space-y-5"
                                >
                                    {/* Cabecera del Stand */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center font-bold text-xl text-teal-700 dark:text-teal-400 overflow-hidden border border-stone-200 dark:border-stone-700 shrink-0">
                                                {emp.logo_url ? (
                                                    <img src={emp.logo_url} alt="" className="w-full h-full object-contain p-2" />
                                                ) : (
                                                    <span>{emp.nombre_comercial?.[0] || "E"}</span>
                                                )}
                                            </div>

                                            <div>
                                                <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                                                    {emp.nombre_comercial}
                                                </h3>
                                                <p className="text-xs text-stone-500 dark:text-stone-400">
                                                    {emp.municipio}, {emp.estado}
                                                </p>
                                            </div>
                                        </div>

                                        <Link
                                            href={`/perfil-publico-empresa/${emp.id}`}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold rounded-xl transition-colors w-fit"
                                        >
                                            <span>Ver Perfil de Empresa</span>
                                            <ExternalLink className="w-3.5 h-3.5" />
                                        </Link>
                                    </div>

                                    {/* Mensaje de bienvenida del stand */}
                                    {part.standMensaje && (
                                        <div className="p-4 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/30 rounded-2xl text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed italic">
                                            &ldquo;{part.standMensaje}&rdquo;
                                        </div>
                                    )}

                                    {/* Vacantes Ofertadas por esta empresa */}
                                    <div className="space-y-3 pt-2">
                                        <h4 className="text-xs font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                                            <Briefcase className="w-3.5 h-3.5 text-teal-600" />
                                            <span>Vacantes Disponibles en la Feria ({emp.vacantes?.length || 0})</span>
                                        </h4>

                                        {emp.vacantes?.length === 0 ? (
                                            <p className="text-xs text-stone-400 italic">
                                                No hay vacantes abiertas registradas actualmente para este stand.
                                            </p>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                                {emp.vacantes.map((v: any) => (
                                                    <div
                                                        key={v.id}
                                                        className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/60 hover:border-teal-500/50 transition-all flex flex-col justify-between gap-2.5"
                                                    >
                                                        <div>
                                                            <h5 className="text-xs font-bold text-stone-900 dark:text-stone-100 line-clamp-1">
                                                                {v.titulo}
                                                            </h5>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-400 bg-teal-100/60 dark:bg-teal-950/60 px-2 py-0.5 rounded-md">
                                                                    {v.tipo_contrato?.replace("_", " ")}
                                                                </span>
                                                                <span className="text-[10px] text-stone-500">
                                                                    {v.modalidad}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <Link
                                                            href={`/inicio`}
                                                            className="text-[11px] font-bold text-teal-600 hover:underline pt-1"
                                                        >
                                                            Postularme &rarr;
                                                        </Link>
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
            </div>

            {/* Modal para que la Empresa configure su stand */}
            {mostrarModalStand && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4">
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                            Configurar Stand Virtual en la Feria
                        </h3>
                        <p className="text-xs text-stone-500">
                            Comparte un mensaje de bienvenida de tu equipo de recursos humanos para los estudiantes que visiten tu stand.
                        </p>

                        <form onSubmit={handleGuardarStand} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                                    Mensaje del Stand (Bienvenida, beneficios, perfil buscado)
                                </label>
                                <textarea
                                    rows={4}
                                    value={standMensaje}
                                    onChange={(e) => setStandMensaje(e.target.value)}
                                    placeholder="Ej: En Hotel Xcaret buscamos talentos de gastronomía y desarrollo para estadías profesionales con apoyo económico y transporte..."
                                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setMostrarModalStand(false)}
                                    className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 rounded-xl"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={guardandoStand}
                                    className="px-5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
                                >
                                    {guardandoStand ? "Guardando..." : "Publicar Stand"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
