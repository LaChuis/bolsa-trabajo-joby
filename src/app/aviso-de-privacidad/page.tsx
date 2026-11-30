import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock, CheckCircle2, AlertCircle, Building2, GraduationCap } from "lucide-react";
import { estaEncendido } from "@/lib/interruptores";

export const metadata = {
    title: "Aviso de Privacidad Integral · Joby UT Chetumal",
    description: "Aviso de Privacidad de la Bolsa de Trabajo Joby de la Universidad Tecnológica de Chetumal conforme a la LFPDPPP (2025).",
};

export default function AvisoPrivacidadPage() {
    // RN-GEN-01, DEC-090: el texto solo describe las funciones encendidas; con el chat, la comunidad o las acreditaciones
    // apagados no se mencionan. En Vercel, un cambio de interruptor se ve en el siguiente despliegue.
    const chat = estaEncendido("chat");
    const comunidad = estaEncendido("comunidad");
    const acreditaciones = estaEncendido("acreditaciones");
    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 antialiased selection:bg-emerald-500 selection:text-white">
            {/* Header Superior */}
            <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200/80">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-600 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Volver a Joby
                    </Link>
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Marco Legal DOF 2025
                        </span>
                        <Link
                            href="/registro"
                            className="text-xs font-medium text-slate-500 hover:text-slate-800"
                        >
                            Registro
                        </Link>
                    </div>
                </div>
            </header>

            {/* Hero Banner */}
            <section className="bg-gradient-to-b from-white via-slate-50 to-slate-100/60 border-b border-slate-200/60 py-12 sm:py-16">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
                    <div className="inline-flex p-3 rounded-2xl bg-emerald-100/80 text-emerald-700 ring-8 ring-emerald-50 mb-6">
                        <Lock className="w-8 h-8" />
                    </div>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
                        Aviso de Privacidad Integral
                    </h1>
                    <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
                        Bolsa de Trabajo Universitaria <span className="font-semibold text-emerald-700">Joby · UT Chetumal</span>. Conoce con total transparencia cómo protegemos y gestionamos tus datos personales.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 font-medium">
                        <span>📅 Última actualización: 25 de Septiembre de 2026</span>
                        <span>•</span>
                        <span>🏛️ Regulación: Secretaría Anticorrupción y Buen Gobierno</span>
                    </div>
                </div>
            </section>

            {/* Contenido Principal */}
            <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
                <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl shadow-slate-200/50 border border-slate-200/80 space-y-12">

                    {/* Resumen Ejecutivo */}
                    <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/80 p-5 sm:p-6">
                        <div className="flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                            <div>
                                <h3 className="text-sm font-bold text-emerald-950 uppercase tracking-wide">
                                    Resumen Clave para Estudiantes y Empresas
                                </h3>
                                <p className="text-sm text-emerald-900/90 mt-1 leading-relaxed">
                                    En Joby utilizamos tus datos <strong>únicamente</strong> para vincular talento universitario de la UT Chetumal con empresas formales. <strong>No vendemos datos a terceros</strong>, <strong>no recabamos datos sensibles</strong> y puedes revocar tus consentimientos o ejercer tus derechos ARCO en cualquier momento.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Sección 1 */}
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">1</span>
                            Identidad y Domicilio del Responsable
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                            La plataforma digital <strong>Joby</strong>, operada en estrecha colaboración con la <strong>Universidad Tecnológica de Chetumal (UT Chetumal)</strong>, con domicilio oficial en Calle Insurgentes No. 330, Col. David Gustavo Gutiérrez, C.P. 77013, Chetumal, Quintana Roo, México, es la entidad responsable del tratamiento, resguardo y protección de sus datos personales conforme a la <em>Ley Federal de Protección de Datos Personales en Posesión de los Particulares (DOF 20 de marzo de 2025)</em>.
                        </p>
                    </section>

                    {/* Sección 2 */}
                    <section className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">2</span>
                            Datos Personales que se Recaban
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-3">
                                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                                    Para Estudiantes y Egresados
                                </div>
                                <ul className="text-xs sm:text-sm text-slate-600 space-y-2 list-disc list-inside">
                                    <li><strong>Identificación:</strong> Nombre(s), apellidos, matrícula escolar (10 dígitos) y fotografía de perfil (opcional).</li>
                                    <li><strong>Contacto:</strong> Correo electrónico institucional obligatorio (@utchetumal.edu.mx) y enlaces a redes profesionales (LinkedIn, GitHub).</li>
                                    <li><strong>Académicos y laborales:</strong> Carrera cursada, cuatrimestre, estatus académico, historial de estadías, proyectos, habilidades, idiomas y Currículum Vitae.</li>
                                    <li><strong>Ubicación:</strong> Municipio y estado de residencia, disponibilidad para reubicación laboral.</li>
                                    {chat && <li><strong>Interacción:</strong> Mensajes directos con reclutadores y permisos sobre documentos compartidos.</li>}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-3">
                                    <Building2 className="w-4 h-4 text-indigo-600" />
                                    Para Empresas y Reclutadores
                                </div>
                                <ul className="text-xs sm:text-sm text-slate-600 space-y-2 list-disc list-inside">
                                    <li><strong>Identificación empresarial:</strong> Nombre comercial, razón social, RFC (Registro Federal de Contribuyentes), logotipo y Constancia de Situación Fiscal en PDF para cotejar razón social y RFC.</li>
                                    <li><strong>Ubicación:</strong> Municipio y estado de operación. El domicilio fiscal no se publica automáticamente.</li>
                                    <li><strong>Contacto de RH:</strong> Nombre completo, cargo, correo de la cuenta verificado y, si se proporciona, teléfono. También se registra la declaración de autorización para gestionar vacantes.</li>
                                    {/* DEC-092: texto provisional, pendiente del visto bueno de Vinculación (DEC-076) */}
                                    <li><strong>Revisión fiscal:</strong> La constancia queda disponible únicamente para el equipo autorizado de revisión. Si coincide con los datos de la empresa, se conserva la última constancia validada mientras exista la cuenta, como respaldo de la verificación, y se reemplaza cuando se valida una nueva; si no coincide, se elimina al registrar el resultado. Se conservan el resultado, la fecha de revisión, el identificador del administrador y quién la descarga.</li>
                                    <li><strong>Ofertas laborales:</strong> Requisitos de vacantes, condiciones laborales, sueldos orientativos y {chat ? "mensajes con postulantes" : "los mensajes de sus respuestas a los postulantes"}.</li>
                                </ul>
                            </div>
                        </div>

                        <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
                            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                            <div>
                                <span className="font-bold">Declaración explícita sobre Datos Sensibles: </span>
                                Joby <strong>NO solicita ni recaba datos personales sensibles</strong> (origen racial o étnico, estado de salud presente o futuro, información genética, creencias religiosas, filosóficas o morales, afiliación sindical, opiniones políticas o preferencia sexual).
                            </div>
                        </div>
                    </section>

                    {/* Sección 3 */}
                    <section className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">3</span>
                            Finalidades del Tratamiento
                        </h2>

                        <div className="space-y-4 text-sm sm:text-base text-slate-600">
                            <div>
                                <h3 className="font-bold text-slate-900 mb-1.5 text-sm uppercase tracking-wide">
                                    A. Finalidades Primarias (Indispensables para el servicio):
                                </h3>
                                <ul className="list-disc list-inside space-y-1.5 pl-1 text-slate-600 text-sm">
                                    <li>Verificar la autenticidad académica del alumno mediante matrícula y correo institucional activo.</li>
                                    <li>Validar a las empresas postulantes (cotejo de RFC y razón social) para prevenir ofertas fraudulentas o riesgos a los alumnos.</li>
                                    <li>Gestionar postulaciones a empleos, servicio social y estadías profesionales.</li>
                                    {chat && <li>Habilitar el canal de mensajería bidireccional seguro entre reclutadores y candidatos.</li>}
                                    {acreditaciones && <li>Acreditar competencias profesionales y horas de estadía avaladas por la empresa y la universidad.</li>}
                                    <li>Garantizar la seguridad informática{comunidad ? " y moderación comunitaria" : ""} de la plataforma.</li>
                                </ul>
                            </div>

                            <div className="pt-2">
                                <h3 className="font-bold text-slate-900 mb-1.5 text-sm uppercase tracking-wide">
                                    B. Finalidades Secundarias (Voluntarias / Requieren consentimiento):
                                </h3>
                                <ul className="list-disc list-inside space-y-1.5 pl-1 text-slate-600 text-sm">
                                    <li><strong>Alertas de empleo inteligentes:</strong> Envío de notificaciones y correos sobre nuevas vacantes cuando tu perfil cuente con un <strong>50% o más de compatibilidad</strong> (carrera, habilidades y modalidad).</li>
                                    <li>Difusión de ferias de empleo, talleres y eventos de empleabilidad de la UT Chetumal.</li>
                                    <li>Exposición voluntaria de perfil público en el directorio de talento para reclutadores activos.</li>
                                </ul>
                                <p className="text-xs text-slate-500 mt-2 italic">
                                    *Puedes desactivar las finalidades secundarias en cualquier momento desde tu perfil o marcando la casilla correspondiente en el registro, sin que ello afecte tu derecho a utilizar la plataforma.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Sección 4 */}
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">4</span>
                            Transferencias y Remisiones de Datos
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                            Joby no comercializa ni cede bases de datos personales a terceros. Las transferencias se limitan estrictamente a:
                        </p>
                        <ul className="text-xs sm:text-sm text-slate-600 space-y-2 list-disc list-inside pl-1">
                            <li><strong>Postulación activa:</strong> La empresa empleadora recibe los datos curriculares que el estudiante decide compartir al postularse a su vacante.</li>
                            <li><strong>Supervisión académica:</strong> La Dirección de Vinculación de la UT Chetumal recibe estadísticas de colocación y seguimiento de estadías.</li>
                            <li><strong>Proveedores de infraestructura (Encargados):</strong> Servicios de base de datos en la nube y despacho de correos transaccionales bajo acuerdos de confidencialidad y procesamiento seguro.</li>
                        </ul>
                    </section>

                    {/* Sección 5 */}
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">5</span>
                            Medidas de Seguridad de la Información
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                            Implementamos medidas de seguridad administrativas, técnicas y físicas para evitar el robo, pérdida, alteración o acceso no autorizado:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-bold text-slate-800 block mb-1">🔐 Cifrado en Tránsito</span>
                                Toda la comunicación viaja cifrada con TLS 1.3 / HTTPS de punta a punta.
                            </div>
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-bold text-slate-800 block mb-1">🛡️ Contraseñas Blindadas</span>
                                Las contraseñas se almacenan mediante hashes criptográficos unidireccionales (bcrypt con salt).
                            </div>
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-bold text-slate-800 block mb-1">🚫 Control Anti-IDOR</span>
                                Validación estricta a nivel de servidor: ningún usuario ajeno puede consultar {chat ? "chats o documentos ajenos" : "postulaciones o documentos ajenos"}.
                            </div>
                        </div>
                    </section>

                    {/* Sección 6 */}
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">6</span>
                            Ejercicio de Derechos ARCO y Revocación
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                            Usted tiene derecho a <strong>Acceder</strong> a sus datos, solicitar su <strong>Rectificación</strong> si son inexactos, solicitar su <strong>Cancelación</strong> (eliminación de cuenta) u <strong>Oponerse</strong> al tratamiento para fines específicos.
                        </p>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2 text-xs sm:text-sm text-slate-700">
                            <div><strong>• Correo para solicitudes ARCO:</strong> <a href="mailto:privacidad@jobychetumal.online" className="text-emerald-700 font-semibold underline">privacidad@jobychetumal.online</a></div>
                            <div><strong>• Requisitos:</strong> Nombre del titular, documento de acreditación (credencial de estudiante UTCH vigente o documento oficial), y descripción clara del derecho solicitado.</div>
                            <div><strong>• Plazos de respuesta:</strong> Máximo <strong>20 días hábiles</strong> para emitir resolución y <strong>15 días hábiles</strong> adicionales para hacerla efectiva. El trámite es completamente <strong>gratuito</strong>.</div>
                        </div>
                    </section>

                    {/* Sección 7 */}
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center">7</span>
                            Autoridad Garante
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                            Si considera que su derecho a la protección de datos personales ha sido vulnerado, puede acudir ante la autoridad federal competente en los términos de la nueva legislación: la <strong>Secretaría Anticorrupción y Buen Gobierno</strong> del Gobierno de México.
                        </p>
                    </section>

                </div>

                <div className="mt-8 text-center">
                    <Link
                        href="/registro"
                        className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02]"
                    >
                        Entendido, continuar con mi Registro
                    </Link>
                </div>
            </main>
        </div>
    );
}
