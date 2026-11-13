import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import {
    Globe,
    MapPin,
    Building2,
    Briefcase,
    ChevronRight,
    Search,
    Instagram,
    Linkedin,
    Twitter,
    Facebook,
    Github,
    ExternalLink,
    CheckCircle2,
    Award,
    BellRing,
    CalendarClock
} from "lucide-react";
import Link from "next/link";
import ShareButton from "@/components/ShareButton";
import { Metadata } from "next";
import { decodeId, encodeId } from "@/lib/hash";
import { getSession } from "@/lib/session";
import PostularButton from "@/components/PostularButton";
import { cn } from "@/lib/utils";
import GallerySection from "@/components/GallerySection";
import { headers } from "next/headers";
import { faltantesParaPostular } from "@/lib/perfilEstudiante";
import { estadoBotonPostular, type EstadoBotonPostular } from "@/lib/reglasPostulacion";
import BotonSeguirEmpresa from "@/components/comunidad/BotonSeguirEmpresa";
import ModalReportar from "@/components/comunidad/ModalReportar";
import PublicacionCard from "@/components/comunidad/PublicacionCard";
import { obtenerTestimoniosEmpresaAction } from "@/actions/empresas/testimonios";
import SeccionTestimoniosEmpresa from "@/components/empresa/SeccionTestimoniosEmpresa";
import { intencionEsDe, leerIntencionPostular } from "@/lib/intentPostulacion";
import { esVisibleParaEstudiantes, filtroFechaLimiteVigente } from "@/lib/vacanteEstatus";
import { textoCierrePostulaciones } from "@/lib/vacanteFechaLimite";
import { fechaGuardadaComoCalendario } from "@/lib/fechasChetumal";
import {
    ESTUDIANTE_VISIBLE,
    PERFIL_VISIBLE,
    SELECT_VISIBILIDAD_EMPRESA,
    empresaVisible,
} from "@/lib/cuentas/visibilidad";

interface Params {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ vacante?: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { id: hashId } = await params;
    const empresaId = decodeId(hashId);

    if (!empresaId) {
        // Verificar si hashId era de una vacante
        const potentialVacanteId = decodeId(hashId);
        if (potentialVacanteId) {
            const vacante = await prisma.vacante.findUnique({
                where: { id: potentialVacanteId },
                include: { empresa: true }
            });
            if (vacante?.empresa) {
                return {
                    title: `${vacante.titulo} en ${vacante.empresa.nombre_comercial} | Joby`,
                    description: vacante.descripcion?.substring(0, 160),
                };
            }
        }
        return { title: "Empresa no encontrada" };
    }

    const [empresa, session] = await Promise.all([
        prisma.empresa.findUnique({
            where: { id: empresaId },
            select: {
                nombre_comercial: true,
                descripcion: true,
                logo_url: true,
                usuarioId: true,
                ...SELECT_VISIBILIDAD_EMPRESA,
            }
        }),
        getSession(),
    ]);

    // RN-GEN-05: igual que la página, solo su dueño ve una empresa inactiva o sin aprobar.
    if (!empresa || (!empresaVisible(empresa) && session?.userId !== empresa.usuarioId)) {
        return { title: "Empresa no encontrada" };
    }

    return {
        title: `${empresa.nombre_comercial} | Perfil Corporativo`,
        description: empresa.descripcion?.substring(0, 160),
        openGraph: {
            title: empresa.nombre_comercial,
            description: empresa.descripcion?.substring(0, 160),
            images: empresa.logo_url ? [empresa.logo_url] : [],
        }
    };
}

export default async function EmpresaPublicPage({ params, searchParams }: Params) {
    const { id: hashId } = await params;
    const { vacante: vacanteHash } = await searchParams;

    const empresaId = decodeId(hashId);
    const highlightedVacanteId = vacanteHash ? decodeId(vacanteHash) : null;

    const empresa = empresaId ? await prisma.empresa.findUnique({
        where: { id: empresaId },
        select: {
            id: true,
            nombre_comercial: true,
            descripcion: true,
            logo_url: true,
            banner_url: true,
            sitio_web: true,
            municipio: true,
            estado: true,
            enlaces: true,
            fotos_empresa: true,
            usuarioId: true,
            ...SELECT_VISIBILIDAD_EMPRESA,
            vacantes: {
                where: {
                    estatus: "ABIERTA",
                    AND: [filtroFechaLimiteVigente()],
                },
                select: {
                    id: true,
                    titulo: true,
                    descripcion: true,
                    tipo_contrato: true,
                    modalidad: true,
                    municipio: true,
                    sueldo_min: true,
                    sueldo_max: true,
                    horario: true,
                    estatus: true,
                    fecha_limite: true,
                    createdAt: true
                },
                orderBy: { createdAt: "desc" }
            }
        }
    }) : null;

    // Si no se encontró la empresa por hashId, verificar si hashId era el identificador de una vacante
    if (!empresa && hashId) {
        const potentialVacanteId = decodeId(hashId);
        if (potentialVacanteId) {
            const vacanteDirecta = await prisma.vacante.findUnique({
                where: { id: potentialVacanteId },
                select: { id: true, empresaId: true }
            });
            if (vacanteDirecta) {
                const targetEmpresaHash = encodeId(vacanteDirecta.empresaId);
                const targetVacanteHash = encodeId(vacanteDirecta.id);
                redirect(`/perfil-publico-empresa/${targetEmpresaHash}?vacante=${targetVacanteHash}`);
            }
        }
        notFound();
    }

    if (!empresa) notFound();

    const session = await getSession();

    // RN-GEN-05: a los demás no se muestra una empresa inactiva o sin aprobar; su dueño sí la ve.
    if (!empresaVisible(empresa) && session?.userId !== empresa.usuarioId) notFound();

    let highlightedVacante = highlightedVacanteId
        ? empresa.vacantes.find(v => v.id === highlightedVacanteId)
        : null;

    // Si se especificó una vacante pero no vino en la lista general de abiertas (ej. fecha límite vencida recientemente), buscarla directamente
    if (!highlightedVacante && highlightedVacanteId) {
        const vacanteIndividual = await prisma.vacante.findFirst({
            where: {
                id: highlightedVacanteId,
                empresaId: empresa.id
            },
            select: {
                id: true,
                titulo: true,
                descripcion: true,
                tipo_contrato: true,
                modalidad: true,
                municipio: true,
                sueldo_min: true,
                sueldo_max: true,
                horario: true,
                estatus: true,
                fecha_limite: true,
                createdAt: true
            }
        });
        if (vacanteIndividual) {
            highlightedVacante = vacanteIndividual;
        }
    }

    const otrasVacantes = highlightedVacante
        ? empresa.vacantes.filter(v => v.id !== highlightedVacante.id)
        : empresa.vacantes;

    // RN-VAC-04: el botón decide con la misma regla que la acción de postular.
    const recibePostulaciones = highlightedVacante
        ? esVisibleParaEstudiantes({ ...highlightedVacante, empresa })
        : false;

    // RN-CTA-16: la vacante guardada de otra cuenta (un equipo compartido) no abre el formulario
    const intentActivo = await leerIntencionPostular();
    const intentParaEstaVacante = intentActivo && highlightedVacante
        ? intentActivo.vacanteId === highlightedVacante.id && (!session || intencionEsDe(intentActivo, session.userId))
        : false;
    let estadoPostulacion: EstadoBotonPostular = "PUEDE_POSTULAR";
    let tieneCVPerfil = false;
    let esPerfilCompleto = false;
    let faltantesPerfil: string[] = [];
    let esEstudiante = false;
    let panelPath = "/inicio";

    if (session) {
        const usuarioInfo = await prisma.user.findUnique({
            where: { id: session.userId },
            include: { estudiante: true },
        });

        if (usuarioInfo) {
            esEstudiante = usuarioInfo.rol === "ESTUDIANTE";
            if (usuarioInfo.rol === "ADMIN") {
                panelPath = "/admin";
            } else if (usuarioInfo.rol === "EMPRESA") {
                panelPath = "/empresa/inicio";
            }
        }

        if (usuarioInfo?.estudiante) {
            tieneCVPerfil = !!usuarioInfo.estudiante.cvArchivoId;
            // RN-POS-02: lo básico del perfil actual; el aviso «Perfil Incompleto» enumera lo que falta
            faltantesPerfil = faltantesParaPostular(usuarioInfo.estudiante).map((f) => f.etiqueta);
            esPerfilCompleto = faltantesPerfil.length === 0;

            if (highlightedVacanteId) {
                const postulacion = await prisma.postulacion.findUnique({
                    where: {
                        estudianteId_vacanteId: {
                            estudianteId: usuarioInfo.estudiante.id,
                            vacanteId: highlightedVacanteId
                        }
                    },
                    select: { estatus: true, motivoResolucion: true, editableHasta: true },
                });
                // RN-POS-03, RN-POS-04 (HZ-66): una cancelada no aparece como enviada
                estadoPostulacion = estadoBotonPostular(postulacion);
            }
        }
    }

    // Resolver PerfilComunidad de la empresa para seguidores y comunidad
    let perfilEmpresa = await prisma.perfilComunidad.findUnique({
        where: { empresaId: empresa.id }
    });
    if (!perfilEmpresa) {
        perfilEmpresa = await prisma.perfilComunidad.create({
            data: {
                empresaId: empresa.id,
                presenciaSocialActiva: true,
                permitirPropuestas: true,
                mostrarEnInternet: true,
            }
        });
    }

    // RN-GEN-05: solo cuentan los seguidores que se pueden mostrar.
    const conteoSeguidores = await prisma.seguimiento.count({
        where: { seguidoPerfilId: perfilEmpresa.id, seguidor: PERFIL_VISIBLE }
    });

    let siguiendoEmpresa = false;
    let miPerfilId: number | null = null;
    if (session) {
        const usuarioActual = await prisma.user.findUnique({
            where: { id: session.userId },
            include: { estudiante: true, empresa: true }
        });
        if (usuarioActual?.estudiante) {
            const perfilEstudiante = await prisma.perfilComunidad.findUnique({
                where: { estudianteId: usuarioActual.estudiante.id }
            });
            if (perfilEstudiante) {
                miPerfilId = perfilEstudiante.id;
                const seg = await prisma.seguimiento.findUnique({
                    where: {
                        seguidorPerfilId_seguidoPerfilId: {
                            seguidorPerfilId: perfilEstudiante.id,
                            seguidoPerfilId: perfilEmpresa.id
                        }
                    }
                });
                siguiendoEmpresa = !!seg;
            }
        }
    }

    // Publicaciones de la empresa
    const publicacionesEmpresaRaw = await prisma.publicacion.findMany({
        where: {
            empresaId: empresa.id,
            activa: true,
            ocultaPorModeracion: false,
            audiencia: session ? undefined : "PUBLICA"
        },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
            vacante: {
                select: {
                    id: true,
                    titulo: true,
                    modalidad: true,
                    tipo_contrato: true,
                    estatus: true,
                }
            },
            _count: {
                select: { reacciones: true }
            },
            reacciones: miPerfilId ? {
                where: { perfilId: miPerfilId },
                select: { id: true }
            } : false
        }
    });

    const publicacionesEmpresa = publicacionesEmpresaRaw.map(p => ({
        id: p.id,
        contenido: p.contenido,
        audiencia: p.audiencia,
        createdAt: p.createdAt,
        empresa: {
            id: empresa.id,
            nombre_comercial: empresa.nombre_comercial,
            logo_url: empresa.logo_url,
            estatus_verificacion: "APROBADA",
        },
        vacante: p.vacante ? {
            id: p.vacante.id,
            titulo: p.vacante.titulo,
            modalidad: p.vacante.modalidad,
            tipo_contrato: p.vacante.tipo_contrato,
            estatus: p.vacante.estatus,
            disponible: p.vacante.estatus === "ABIERTA",
        } : null,
        conteoLikes: p._count.reacciones,
        dioLike: miPerfilId ? (Array.isArray(p.reacciones) && p.reacciones.length > 0) : false,
        esMio: session?.userId === empresa.id,
    }));

    // Experiencias de estudiantes compartidas voluntariamente vinculadas a esta empresa (Fase 4)
    const experienciasCompartidas = await prisma.experienciaEstudiante.findMany({
        where: {
            empresaId: empresa.id,
            compartidaEnMuro: true,
            estudiante: ESTUDIANTE_VISIBLE // RN-GEN-05
        },
        include: {
            estudiante: {
                select: {
                    id: true,
                    nombre: true,
                    apellidoPaterno: true,
                    foto_perfil_url: true,
                    carrera: { select: { nombre: true } }
                }
            }
        },
        orderBy: { updatedAt: "desc" },
        take: 6
    });

    // Testimonios estructurados sobre estadías (Fase 5)
    const testimoniosRes = await obtenerTestimoniosEmpresaAction(empresa.id);
    let experienciaParaEvaluar = null;
    if (session && esEstudiante) {
        const usuarioActual = await prisma.user.findUnique({
            where: { id: session.userId },
            include: { estudiante: true }
        });
        if (usuarioActual?.estudiante) {
            experienciaParaEvaluar = await prisma.experienciaEstudiante.findFirst({
                where: {
                    estudianteId: usuarioActual.estudiante.id,
                    empresaId: empresa.id,
                    estatusConfirmacion: { in: ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION", "ACREDITACION_AUTOMATICA"] as any }
                }
            });
        }
    }

    const getSocialIcon = (platform: string) => {
        const p = platform.toLowerCase();
        if (p.includes('linkedin')) return <Linkedin className="w-5 h-5" />;
        if (p.includes('instagram')) return <Instagram className="w-5 h-5" />;
        if (p.includes('facebook')) return <Facebook className="w-5 h-5" />;
        if (p.includes('twitter') || p.includes('x.com')) return <Twitter className="w-5 h-5" />;
        if (p.includes('github')) return <Github className="w-5 h-5" />;
        return <ExternalLink className="w-5 h-5" />;
    };

    const enlaces = Object.entries(empresa.enlaces as Record<string, string> || {})
        .filter(([_, url]) => url && url.trim() !== "");

    const host = (await headers()).get("host");
    // Detectar si es un entorno local (localhost, 127.0.0.1, o IPs de red local 192.168.x.x)
    const isLocal = host?.includes("localhost") ||
        host?.includes("127.0.0.1") ||
        host?.startsWith("192.168.") ||
        host?.startsWith("172.") ||
        host?.startsWith("10.");

    const protocol = isLocal ? "http" : "https";
    const shortUrl = `${protocol}://${host}/e/${hashId}${vacanteHash ? `?vacante=${vacanteHash}` : ""}`;

    return (
        <div className="min-h-screen bg-gray-50/50" suppressHydrationWarning>
            {/* HERO SECTION DE IMPACTO */}
            <div className="relative h-[480px] w-full overflow-hidden bg-gray-900" suppressHydrationWarning>
                {/* Banner de Fondo Opcional */}
                {empresa.banner_url ? (
                    <div className="absolute inset-0" suppressHydrationWarning>
                        <img src={empresa.banner_url} alt="Portada" className="w-full h-full object-cover opacity-70 scale-105" />
                        {/* Mejora de Contraste con Gradientes Multi-Capa */}
                        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/60 to-transparent"></div>
                        <div className="absolute inset-0 bg-gradient-to-r from-gray-900/40 via-transparent to-transparent"></div>
                    </div>
                ) : (
                    <>
                        {/* Fondo con Brillo/Gradiente Premium x Defecto */}
                        <div className="absolute inset-0 bg-gradient-to-br from-teal-900 via-gray-900 to-black opacity-90"></div>
                        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-teal-500/10 rounded-full blur-[120px] -mr-48 -mt-48"></div>
                        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-[100px] -ml-24 -mb-24"></div>
                    </>
                )}

                <div className="max-w-6xl mx-auto px-6 h-full flex items-end pb-16 relative z-10">
                    <div className="flex flex-col md:flex-row items-center md:items-end gap-8 w-full">
                        <div className="w-48 h-48 bg-white rounded-[40px] p-2 shadow-2xl border-8 border-white/20 shrink-0 transform -rotate-1 hover:rotate-0 transition-transform duration-500 overflow-hidden">
                            {empresa.logo_url ? (
                                <img src={empresa.logo_url} alt={empresa.nombre_comercial} className="w-full h-full object-contain rounded-[32px]" />
                            ) : (
                                <div className="w-full h-full bg-teal-50 rounded-[32px] flex items-center justify-center">
                                    <Building2 className="w-16 h-16 text-teal-600" />
                                </div>
                            )}
                        </div>

                        <div className="flex-1 text-center md:text-left space-y-4">
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-teal-500/20 text-teal-300 backdrop-blur-md rounded-full text-xs font-black uppercase tracking-wider border border-teal-500/30">
                                    Empresa Verificada
                                </span>
                                {(empresa.municipio || empresa.estado) && (
                                    <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white/10 text-white backdrop-blur-md rounded-full text-xs font-bold">
                                        <MapPin className="w-3.5 h-3.5" />
                                        {empresa.municipio && `${empresa.municipio}, `}{empresa.estado}
                                    </span>
                                )}
                            </div>

                            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tight drop-shadow-sm">
                                {empresa.nombre_comercial}
                            </h1>

                            <div className="pt-2 flex flex-wrap items-center gap-3 justify-center md:justify-start">
                                <ShareButton
                                    title={empresa.nombre_comercial}
                                    text={`¡Mira las vacantes de ${empresa.nombre_comercial} en Joby!`}
                                    url={shortUrl}
                                    variant="premium"
                                    showQR={true}
                                />
                                <BotonSeguirEmpresa
                                    destinoPerfilId={perfilEmpresa.id}
                                    inicialSiguiendo={siguiendoEmpresa}
                                    inicialConteoSeguidores={conteoSeguidores}
                                    nombreEmpresa={empresa.nombre_comercial}
                                />
                                <ModalReportar
                                    tipoDestino="PERFIL_EMPRESA"
                                    targetId={perfilEmpresa.id}
                                    tituloElemento={`Empresa ${empresa.nombre_comercial}`}
                                />
                                {highlightedVacante && (
                                    <a 
                                        href="#vacante-seleccionada"
                                        className="inline-flex items-center gap-2 px-4 py-2 bg-teal-500 hover:bg-teal-400 text-white font-extrabold text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-teal-500/20 transition-all"
                                    >
                                        <span>🎯 Ver vacante seleccionada</span>
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* CONTENIDO PRINCIPAL */}
            <main className="max-w-6xl mx-auto px-6 pt-10 pb-24">
                {intentParaEstaVacante && estadoPostulacion === "PUEDE_POSTULAR" && (
                    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
                        <BellRing className="w-5 h-5 mt-0.5 shrink-0" />
                        <div className="flex-1">
                            <p className="font-bold">Continúa tu postulación cuando estés listo.</p>
                            <p className="mt-1 text-xs leading-relaxed">
                                Guarda la vacante seleccionada. Cuando confirmes, tu postulación se enviará con tu perfil verificado.
                            </p>
                        </div>
                    </div>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                    {/* COLUMNA IZQUIERDA (Principal) */}
                    <div className="lg:col-span-8 space-y-8">
                        {/* Vacante Destacada / Seleccionada */}
                        {highlightedVacante && (
                            <div id="vacante-seleccionada" className="bg-white rounded-[40px] p-8 shadow-sm border-2 border-teal-500 relative overflow-hidden group scroll-mt-24">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 rounded-full blur-3xl"></div>
                                <div className="relative z-10">
                                    <div className="flex items-center justify-between gap-4 mb-4">
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-xs font-bold border border-teal-100">
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            Vacante Seleccionada
                                        </span>
                                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                                            Presupuesto Bruto
                                        </span>
                                    </div>

                                    <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-2 mb-6">
                                        <h2 className="text-3xl font-black text-gray-900 tracking-tight">
                                            {highlightedVacante.titulo}
                                        </h2>
                                        {highlightedVacante.sueldo_min || highlightedVacante.sueldo_max ? (
                                            <span className="text-3xl font-black text-teal-600" suppressHydrationWarning>
                                                ${highlightedVacante.sueldo_min?.toLocaleString()}
                                                {highlightedVacante.sueldo_max && ` - $${highlightedVacante.sueldo_max.toLocaleString()}`}
                                            </span>
                                        ) : (
                                            <span className="text-3xl font-black text-gray-300">---</span>
                                        )}
                                    </div>

                                    {/* Atributos Clave */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
                                        <div className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Modalidad</span>
                                            <span className="text-xs font-bold text-gray-700">{highlightedVacante.modalidad}</span>
                                        </div>
                                        <div className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Horario</span>
                                            <span className="text-xs font-bold text-gray-700">{highlightedVacante.horario || "No especificado"}</span>
                                        </div>
                                        <div className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Contrato</span>
                                            <span className="text-xs font-bold text-gray-700">{highlightedVacante.tipo_contrato}</span>
                                        </div>
                                        <div className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Ubicación</span>
                                            <span className="text-xs font-bold text-gray-700">{highlightedVacante.municipio || "Chetumal"}</span>
                                        </div>
                                    </div>

                                    {/* RN-VAC-04: hasta cuándo recibe postulaciones, en la hora oficial */}
                                    {highlightedVacante.fecha_limite && recibePostulaciones && (
                                        <p className="flex items-center gap-2 text-sm font-bold text-teal-700 mb-6">
                                            <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            {textoCierrePostulaciones(fechaGuardadaComoCalendario(highlightedVacante.fecha_limite))}
                                        </p>
                                    )}

                                    {/* Descripción larga de la vacante */}
                                    <div className="bg-gray-50/50 rounded-3xl p-6 border border-gray-100 mb-8">
                                        <p className="text-gray-600 text-sm font-semibold leading-relaxed whitespace-pre-line">
                                            {highlightedVacante.descripcion}
                                        </p>
                                    </div>

                                    {/* Botón de Postulación de Estudiante */}
                                    {(!session || esEstudiante) && (
                                        <PostularButton
                                            vacanteId={highlightedVacante.id}
                                            vacanteTitulo={highlightedVacante.titulo}
                                            empresaNombre={empresa.nombre_comercial}
                                            tieneCVPerfil={tieneCVPerfil}
                                            tipoContrato={highlightedVacante.tipo_contrato}
                                            estadoPostulacion={estadoPostulacion}
                                            recibePostulaciones={recibePostulaciones}
                                            isLoggedIn={!!session}
                                            esPerfilCompleto={esPerfilCompleto}
                                            faltantesPerfil={faltantesPerfil}
                                            autoAbrirModal={intentParaEstaVacante && esPerfilCompleto && !!session}
                                            redirectAlLogin={`/perfil-publico-empresa/${encodeId(empresa.id)}?vacante=${encodeId(highlightedVacante.id)}`}
                                        />
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Descripción / Sobre Nosotros */}
                        <div className="bg-white rounded-[40px] p-8 md:p-10 shadow-sm border border-gray-100">
                            <h2 className="text-2xl font-black text-gray-900 mb-6 flex items-center gap-3">
                                <Building2 className="w-6 h-6 text-teal-500" />
                                Acerca de la empresa
                            </h2>
                            <p className="text-gray-600 text-sm font-semibold leading-relaxed whitespace-pre-line">
                                {empresa.descripcion || "Sin descripción disponible."}
                            </p>
                        </div>

                        {/* Publicaciones Comunitarias de la Empresa */}
                        {publicacionesEmpresa.length > 0 && (
                            <div className="space-y-4 pt-4 border-t border-gray-100">
                                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                                    <span>Novedades y Publicaciones</span>
                                    <span className="text-xs font-semibold px-2 py-0.5 bg-teal-50 text-teal-700 rounded-full">
                                        {publicacionesEmpresa.length}
                                    </span>
                                </h3>
                                <div className="space-y-4">
                                    {publicacionesEmpresa.map(pub => (
                                        <PublicacionCard key={pub.id} publicacion={pub as any} />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Experiencias y Prácticas Compartidas Voluntariamente (Fase 4) */}
                        {experienciasCompartidas.length > 0 && (
                            <div className="bg-white rounded-[40px] p-8 shadow-sm border border-gray-100 space-y-6">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                                        <Award className="w-5 h-5 text-teal-600" />
                                        <span>Experiencias y Prácticas Compartidas</span>
                                        <span className="text-xs font-semibold px-2 py-0.5 bg-teal-50 text-teal-700 rounded-full">
                                            {experienciasCompartidas.length}
                                        </span>
                                    </h3>
                                </div>
                                <p className="text-xs text-gray-500">
                                    Proyectos y testimonios desarrollados por estudiantes de la UT Chetumal que decidieron compartir su experiencia en esta empresa.
                                </p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {experienciasCompartidas.map(exp => (
                                        <div key={exp.id} className="p-4 rounded-2xl border border-teal-100 bg-teal-50/30 space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <h4 className="text-xs font-bold text-gray-900 truncate">{exp.puestoFuncion}</h4>
                                                    <p className="text-[11px] text-teal-700 font-semibold truncate">
                                                        {exp.estudiante.nombre} {exp.estudiante.apellidoPaterno}
                                                    </p>
                                                    <p className="text-[10px] text-gray-400">{exp.estudiante.carrera?.nombre || "UT Chetumal"}</p>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                                                    Confirmada
                                                </span>
                                            </div>
                                            {exp.aportacionLogro && (
                                                <p className="text-xs text-gray-700 bg-white p-2.5 rounded-xl border border-teal-100/60 italic">
                                                    "{exp.aportacionLogro}"
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Testimonios Estructurados de Estadías (Fase 5) */}
                        <SeccionTestimoniosEmpresa
                            empresaId={empresa.id}
                            empresaNombre={empresa.nombre_comercial}
                            testimonios={testimoniosRes.testimonios || []}
                            estadisticas={testimoniosRes.estadisticas || {
                                total: 0,
                                promedioGeneral: 0,
                                promedioAprendizaje: 0,
                                promedioTutor: 0,
                                promedioAmbiente: 0,
                                promedioApoyos: 0,
                                porcentajeRecomienda: 0
                            }}
                            experienciaConfirmadaParaEvaluar={experienciaParaEvaluar}
                        />

                        {/* Instalaciones y Equipo */}
                        {empresa.fotos_empresa && empresa.fotos_empresa.length > 0 && (
                            <GallerySection fotos={empresa.fotos_empresa} />
                        )}
                    </div>

                    {/* COLUMNA DERECHA (SIDEBAR) */}
                    <div className="lg:col-span-4 space-y-8">
                        <div className="bg-white rounded-[40px] p-8 shadow-sm border border-gray-100 sticky top-24">
                            <h3 className="text-lg font-black text-gray-900 mb-6 flex items-center gap-3">
                                <Search className="w-5 h-5 text-teal-500" />
                                Búsqueda Rápida
                            </h3>
                            <div className="space-y-4">
                                {(!session || esEstudiante) && (
                                    <Link
                                        href="/inicio"
                                        className="block w-full py-4 bg-gray-50 hover:bg-gray-100 text-gray-600 font-bold rounded-2xl text-center transition-all"
                                    >
                                        Ver todas las vacantes
                                    </Link>
                                )}
                                {session && (
                                    <Link
                                        href={panelPath}
                                        className="block w-full py-4 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-2xl text-center transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
                                    >
                                        Ir a mi Panel
                                    </Link>
                                )}
                                {enlaces.length > 0 && (
                                    <div className="pt-6 border-t border-gray-100">
                                        <p className="text-xs font-bold text-gray-400 mb-4 flex items-center gap-2">
                                            <ExternalLink className="w-3 h-3" />
                                            Sigue a {empresa.nombre_comercial} en redes
                                        </p>
                                        <div className="grid grid-cols-2 gap-3">
                                            {enlaces.map(([platform, url]) => (
                                                <a key={platform} href={url} target="_blank" className="flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-teal-50 rounded-xl text-gray-500 hover:text-teal-700 transition-colors text-xs font-bold uppercase tracking-tighter">
                                                    {platform}
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
