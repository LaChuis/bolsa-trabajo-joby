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

export const empresaEditable = (estatus: EstatusEmpresa): boolean =>
    ESTADOS_EDITABLES_POR_EMPRESA.includes(estatus);
