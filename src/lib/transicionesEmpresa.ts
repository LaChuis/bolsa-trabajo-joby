import { EstatusEmpresa } from "@prisma/client";

export type TransicionEmpresa = {
    desde: EstatusEmpresa;
    hacia: EstatusEmpresa;
    actor: "EMPRESA" | "ADMIN";
};

export const TRANSICIONES_PERMITIDAS: TransicionEmpresa[] = [
    { desde: "SIN_ENVIAR", hacia: "PENDIENTE", actor: "EMPRESA" },
    { desde: "REQUIERE_CAMBIOS", hacia: "PENDIENTE", actor: "EMPRESA" },
    { desde: "PENDIENTE", hacia: "REQUIERE_CAMBIOS", actor: "ADMIN" },
    { desde: "PENDIENTE", hacia: "APROBADA", actor: "ADMIN" },
    { desde: "PENDIENTE", hacia: "RECHAZADA", actor: "ADMIN" },
    { desde: "APROBADA", hacia: "REQUIERE_CAMBIOS", actor: "ADMIN" },
    { desde: "APROBADA", hacia: "SUSPENDIDA", actor: "ADMIN" },
    { desde: "RECHAZADA", hacia: "PENDIENTE", actor: "ADMIN" },
    { desde: "SUSPENDIDA", hacia: "PENDIENTE", actor: "ADMIN" },
];

export const esTransicionValida = (desde: EstatusEmpresa, hacia: EstatusEmpresa, actor: "EMPRESA" | "ADMIN"): boolean =>
    TRANSICIONES_PERMITIDAS.some((t) => t.desde === desde && t.hacia === hacia && t.actor === actor);

export const ESTADOS_EDITABLES_POR_EMPRESA: EstatusEmpresa[] = [
    "SIN_ENVIAR",
    "REQUIERE_CAMBIOS",
    "PENDIENTE",
];

/** Datos de verificación (razón social, RFC, ubicación, contacto y CSF): solo antes de aprobarse o en correcciones. */
export const empresaEditable = (estatus: EstatusEmpresa): boolean =>
    ESTADOS_EDITABLES_POR_EMPRESA.includes(estatus);

/**
 * RN-EMP-11 (DEC-017): la empresa aprobada también edita su perfil público (descripción, logo, banner, fotos,
 * sitio web, redes y teléfono) sin volver a revisión.
 */
export const empresaEditaPerfilPublico = (estatus: EstatusEmpresa): boolean =>
    empresaEditable(estatus) || estatus === "APROBADA";

/**
 * DEC-017, DEC-070: la aprobada reemplaza, pero no quita, el logo, la descripción y su última foto. Antes de
 * aprobarse puede quitarlos; para aprobarla se exigen (DEC-015, DEC-028).
 */
export const exigePerfilPublicoCompleto = (estatus: EstatusEmpresa): boolean => estatus === "APROBADA";
