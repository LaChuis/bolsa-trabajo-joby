import { RolUsuario } from "@prisma/client";

export type AccionAdministrativa =
    | "admin.dashboard"
    | "admin.empresas.revisar"
    | "admin.empresas.aprobar"
    | "admin.empresas.rechazar"
    | "admin.empresas.suspender"
    | "admin.empresas.reactivar"
    | "admin.empresas.csf.descargar"
    | "admin.empresas.csf.revisar"
    | "admin.moderacion.ver"
    | "admin.moderacion.resolver"
    | "admin.configuracion.ver"
    | "admin.configuracion.editar"
    | "admin.configuracion.admin.crear"
    | "admin.configuracion.admin.editar";

type PerfilAdministrador = {
    rol: RolUsuario;
    esSuperAdmin?: boolean;
} | null;

const PERMISOS_ADMIN: AccionAdministrativa[] = [
    "admin.dashboard",
    "admin.empresas.revisar",
    "admin.empresas.aprobar",
    "admin.empresas.rechazar",
    "admin.empresas.suspender",
    "admin.empresas.reactivar",
    "admin.empresas.csf.descargar",
    "admin.empresas.csf.revisar",
    "admin.moderacion.ver",
    "admin.moderacion.resolver",
];

const PERMISOS_SUPERADMIN: AccionAdministrativa[] = [
    ...PERMISOS_ADMIN,
    "admin.configuracion.ver",
    "admin.configuracion.editar",
    "admin.configuracion.admin.crear",
    "admin.configuracion.admin.editar",
];

export function puedeAcceder(
    admin: PerfilAdministrador,
    accion: AccionAdministrativa,
): boolean {
    if (!admin || admin.rol !== "ADMIN") return false;
    const permitidos = admin.esSuperAdmin ? PERMISOS_SUPERADMIN : PERMISOS_ADMIN;
    return permitidos.includes(accion);
}

export function esAccionReservadaSuperAdmin(accion: AccionAdministrativa): boolean {
    return !PERMISOS_ADMIN.includes(accion);
}
