import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import RevisionWizardClient from "./RevisionWizardClient"
import EstadoCuentaAdmin from "@/components/admin/EstadoCuentaAdmin"
import VacantesEmpresaAdmin from "@/components/admin/VacantesEmpresaAdmin"
import CuentaEmpresaAdmin from "@/components/admin/CuentaEmpresaAdmin"
import HistorialEmpresaAdmin from "@/components/admin/HistorialEmpresaAdmin"
import { formatearInstante } from "@/lib/fechasChetumal"
import { exigirPermisoAdmin } from "@/lib/auth/exigirPermisoAdmin"
import { puedeAcceder } from "@/lib/permisosAdmin"
import { accionesAdminEmpresa } from "@/lib/transicionesEmpresa"
import { faltantesParaAprobar } from "@/lib/perfilEmpresa"

export default async function RevisionEmpresaPage(props: { params: Promise<{ id: string }> }) {
    // La página revisa el permiso por su cuenta: el layout no basta en una navegación parcial
    const adminUsuarioId = await exigirPermisoAdmin("admin.empresas.revisar")
    const params = await props.params;
    const empresaId = parseInt(params.id);

    if (isNaN(empresaId)) return notFound();

    const empresa = await prisma.empresa.findUnique({
        where: { id: empresaId },
        include: {
            usuario: { select: { correo: true, estadoCuenta: true, estadoCuentaAt: true, estadoCuentaMotivo: true } },
            // HZ-36 (KAN-47): el nombre del admin en la fecha; nada más de su registro llega al navegador
            comunicaciones: {
                orderBy: { createdAt: "desc" },
                select: { id: true, asunto: true, mensaje: true, tipo: true, createdAt: true, adminNombre: true },
            },
            constanciaFiscal: {
                select: {
                    archivoSubidoAt: true,
                    resultado: true,
                    revisadaAt: true,
                    revisadaPorId: true,
                },
            },
        }
    });

    if (!empresa) return notFound();

    // RN-ADM-06: la sección de vacantes y su botón, solo con sus permisos (el servidor los revisa de nuevo)
    const perfilAdmin = await prisma.admin.findUnique({ where: { usuarioId: adminUsuarioId }, select: { esSuperAdmin: true } })
    const permisos = { rol: "ADMIN" as const, esSuperAdmin: perfilAdmin?.esSuperAdmin }
    const puedeVerVacantes = puedeAcceder(permisos, "admin.vacantes.ver")
    const puedeRetirarVacantes = puedeAcceder(permisos, "admin.vacantes.retirar")
    // RN-EMP-16 (DEC-045): cambiar el correo y el nombre comercial, cada uno con su permiso
    const puedeCambiarCorreo = puedeAcceder(permisos, "admin.empresas.correo.cambiar")
    const puedeCambiarNombre = puedeAcceder(permisos, "admin.empresas.nombre.cambiar")

    // Parse links safely
    let enlacesParsed = {};
    if (empresa.enlaces) {
        try {
           enlacesParsed = typeof empresa.enlaces === "string" ? JSON.parse(empresa.enlaces) : empresa.enlaces;
        } catch {}
    }

    const { constanciaFiscal: documentoFiscal, ...empresaSinDocumento } = empresa;
    // RN-ADM-03: la pantalla solo ofrece lo que el servidor acepta; RN-EMP-03: y dice qué falta para aprobar
    const acciones = accionesAdminEmpresa(empresa)
    const faltantesAprobar = faltantesParaAprobar(empresa, documentoFiscal?.resultado === "VALIDADA")

    return (
        <div className="p-6 lg:p-10 max-w-7xl mx-auto font-sans">
            {/* Header + Regresar */}
            <header className="mb-8 flex items-center justify-between">
                <div>
                    <Link href="/admin/empresas" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-primary transition-colors mb-4">
                        <ChevronLeft className="w-4 h-4 mr-1" /> Volver a Empresas
                    </Link>
                    <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-white shadow-sm border border-gray-100 flex items-center justify-center overflow-hidden">
                            {empresa.logo_url ? (
                                <img src={empresa.logo_url} alt="Logo" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-2xl font-bold text-primary">{empresa.nombre_comercial.charAt(0).toUpperCase()}</span>
                            )}
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight text-gray-900">{empresa.nombre_comercial}</h1>
                            <p className="text-gray-500 text-sm">RFC: <span className="font-mono text-gray-700 bg-gray-100 px-2 py-0.5 rounded">{empresa.rfc || "N/A"}</span></p>
                        </div>
                    </div>
                </div>

                {/* Badge de Estatus Superior */}
                <div className={`px-4 py-2 rounded-2xl border flex items-center gap-2 shadow-sm 
                    ${empresa.estatus_verificacion === "APROBADA" ? "bg-emerald-50 border-emerald-100 text-emerald-700" :
                    empresa.estatus_verificacion === "PENDIENTE" ? "bg-amber-50 border-amber-100 text-amber-700" :
                    empresa.estatus_verificacion === "REQUIERE_CAMBIOS" ? "bg-orange-50 border-orange-100 text-orange-700" :
                    empresa.estatus_verificacion === "RECHAZADA" ? "bg-red-50 border-red-100 text-red-700" :
                    "bg-gray-50 border-gray-200 text-gray-600"}`}>
                    <div className={`w-2 h-2 rounded-full ${
                        empresa.estatus_verificacion === "APROBADA" ? "bg-emerald-500" :
                        empresa.estatus_verificacion === "PENDIENTE" ? "bg-amber-500 animate-pulse" :
                        empresa.estatus_verificacion === "REQUIERE_CAMBIOS" ? "bg-orange-500 animate-pulse" :
                        empresa.estatus_verificacion === "RECHAZADA" ? "bg-red-500" : "bg-gray-500"
                    }`}></div>
                    <span className="font-bold text-sm tracking-tight">{empresa.estatus_verificacion.replace("_", " ")}</span>
                </div>
            </header>

            {/* RN-CTA-11, RN-ADM-05 (DEC-045): desactivar o reactivar la cuenta de la empresa */}
            <EstadoCuentaAdmin
                usuarioId={empresa.usuarioId}
                rol="EMPRESA"
                estado={empresa.usuario.estadoCuenta}
                cambioAt={formatearInstante(empresa.usuario.estadoCuentaAt, "larga")}
                motivo={empresa.usuario.estadoCuentaMotivo}
            />

            {/* RN-EMP-16 (DEC-018, DEC-045): correo de acceso y nombre comercial */}
            <CuentaEmpresaAdmin
                empresaId={empresa.id}
                correo={empresa.usuario.correo}
                nombreComercial={empresa.nombre_comercial}
                contacto={{
                    nombre: empresa.nombre,
                    apellidoPaterno: empresa.apellidoPaterno,
                    apellidoMaterno: empresa.apellidoMaterno ?? "",
                    cargo: empresa.cargo_contacto,
                }}
                cuentaActiva={empresa.usuario.estadoCuenta === "ACTIVA"}
                puedeCambiarCorreo={puedeCambiarCorreo}
                puedeCambiarNombre={puedeCambiarNombre}
            />

            {/* Inyectamos el componente de Cliente que dominará la UI de Vista */}
            <RevisionWizardClient 
                empresa={empresaSinDocumento}
                enlaces={enlacesParsed as Record<string, string>}
                constanciaFiscal={{
                    disponible: documentoFiscal?.resultado === "PENDIENTE" && Boolean(documentoFiscal.archivoSubidoAt),
                    resultado: documentoFiscal?.resultado || null,
                    subidaAt: documentoFiscal?.archivoSubidoAt?.toISOString() || null,
                    revisadaAt: documentoFiscal?.revisadaAt?.toISOString() || null,
                }}
                acciones={acciones}
                faltantesAprobar={faltantesAprobar}
            />

            {/* RN-ADM-06 (DEC-046): sus vacantes, con «Retirar» */}
            {puedeVerVacantes && <VacantesEmpresaAdmin empresaId={empresa.id} puedeRetirar={puedeRetirarVacantes} />}

            {/* RN-EMP-12, RN-EMP-16 (DEC-021, DEC-050): cambios de la cuenta y movimientos de la CSF */}
            <HistorialEmpresaAdmin empresaId={empresa.id} />
        </div>
    )
}
