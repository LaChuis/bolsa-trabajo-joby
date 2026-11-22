import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
    ACCION_CUENTA_DESACTIVADA, ACCION_CUENTA_REACTIVADA, OBJETIVO_EMPRESA, quienEnBitacora,
} from "@/lib/cuentas/bitacora";
import {
    ACCION_CORREO_CAMBIADO, ACCION_CSF_BORRADA_SIN_ENVIAR, ACCION_CSF_DESCARGADA, ACCION_CSF_REVISADA, ACCION_EMPRESA_APROBADA,
    ACCION_EMPRESA_CORRECCIONES_PEDIDAS, ACCION_EMPRESA_REACTIVADA, ACCION_EMPRESA_RECHAZADA, ACCION_EMPRESA_SUSPENDIDA,
    ACCION_NOMBRE_COMERCIAL_CAMBIADO, ACCION_SOLICITUD_ENVIADA,
} from "./accionesBitacora";

// RN-EMP-12, RN-EMP-16, RN-ADM-07 (DEC-021, DEC-050): el historial de la cuenta de una empresa, para su ficha en el
// panel. Vive en la bitácora (`BitacoraAdmin`): no se sobrescribe. No hay pantalla de toda la bitácora (PM, 2026-11-22).

const ACCIONES_HISTORIAL = [
    ACCION_CORREO_CAMBIADO, ACCION_NOMBRE_COMERCIAL_CAMBIADO, ACCION_CSF_REVISADA, ACCION_CSF_DESCARGADA, ACCION_CSF_BORRADA_SIN_ENVIAR,
    ACCION_SOLICITUD_ENVIADA, ACCION_EMPRESA_APROBADA, ACCION_EMPRESA_CORRECCIONES_PEDIDAS, ACCION_EMPRESA_RECHAZADA,
    ACCION_EMPRESA_SUSPENDIDA, ACCION_EMPRESA_REACTIVADA, ACCION_CUENTA_DESACTIVADA, ACCION_CUENTA_REACTIVADA,
];
// Las descargas de la CSF también cuentan; con 100 caben varios ciclos de revisión sin esconder los cambios
export const LIMITE_HISTORIAL_EMPRESA = 100;

export type RegistroHistorialEmpresa = {
    id: number;
    fecha: Date;
    quien: string;
    titulo: string;
    detalle: string | null;
    motivo: string | null;
};

function campo(valor: Prisma.JsonValue | null, nombre: string): string | null {
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
    const dato = valor[nombre];
    return typeof dato === "string" ? dato : null;
}

const RESULTADO_CSF: Record<string, string> = {
    VALIDADA: "Coincide con el expediente",
    CORRECCION_REQUERIDA: "No coincide: se pidió corregir",
};

const ETIQUETA_ESTATUS: Record<string, string> = {
    SIN_ENVIAR: "Sin enviar", PENDIENTE: "En revisión", REQUIERE_CAMBIOS: "Requiere cambios", APROBADA: "Aprobada",
    RECHAZADA: "Rechazada", SUSPENDIDA: "Suspendida",
};
const ETIQUETA_ESTADO_CUENTA: Record<string, string> = { ACTIVA: "Activa", DESACTIVADA: "Desactivada" };

const TITULO_CAMBIO_ESTADO: Record<string, string> = {
    [ACCION_SOLICITUD_ENVIADA]: "Solicitud enviada a revisión",
    [ACCION_EMPRESA_APROBADA]: "Aprobación",
    [ACCION_EMPRESA_CORRECCIONES_PEDIDAS]: "Correcciones pedidas",
    [ACCION_EMPRESA_RECHAZADA]: "Rechazo",
    [ACCION_EMPRESA_SUSPENDIDA]: "Suspensión",
    [ACCION_EMPRESA_REACTIVADA]: "Reactivación",
};

/** «Antes → después» de un estado guardado en la bitácora. */
function transicion(antes: Prisma.JsonValue | null, despues: Prisma.JsonValue | null, campoEstado: string, etiquetas: Record<string, string>) {
    const de = campo(antes, campoEstado);
    const a = campo(despues, campoEstado);
    if (!de && !a) return null;
    return `${de ? (etiquetas[de] ?? de) : "—"} → ${a ? (etiquetas[a] ?? a) : "—"}`;
}

/** Textos provisionales (filas 13 y 22 de «Detalles por definir»). */
function describir(accion: string, antes: Prisma.JsonValue | null, despues: Prisma.JsonValue | null) {
    const tituloEstado = TITULO_CAMBIO_ESTADO[accion];
    if (tituloEstado) {
        const pidioCsf = despues && typeof despues === "object" && !Array.isArray(despues) && despues.csfNueva === true;
        const estados = transicion(antes, despues, "estatus", ETIQUETA_ESTATUS);
        return { titulo: tituloEstado, detalle: [estados, pidioCsf ? "Se pidió una constancia nueva" : null].filter(Boolean).join(" · ") || null };
    }
    switch (accion) {
        case ACCION_CUENTA_DESACTIVADA:
            return { titulo: "Cuenta desactivada", detalle: transicion(antes, despues, "estadoCuenta", ETIQUETA_ESTADO_CUENTA) };
        case ACCION_CUENTA_REACTIVADA:
            return { titulo: "Cuenta reactivada", detalle: transicion(antes, despues, "estadoCuenta", ETIQUETA_ESTADO_CUENTA) };
        case ACCION_CORREO_CAMBIADO:
            return { titulo: "Cambio de correo", detalle: `${campo(antes, "correo") ?? "—"} → ${campo(despues, "correo") ?? "—"}` };
        case ACCION_NOMBRE_COMERCIAL_CAMBIADO:
            return { titulo: "Cambio de nombre comercial", detalle: `${campo(antes, "nombreComercial") ?? "—"} → ${campo(despues, "nombreComercial") ?? "—"}` };
        case ACCION_CSF_REVISADA: {
            const resultado = campo(despues, "resultado");
            const textoResultado = resultado ? (RESULTADO_CSF[resultado] ?? resultado) : null;
            // Si no coincidió, la empresa pasó a correcciones en la misma acción (KAN-47)
            const estados = campo(despues, "estatus") ? transicion(antes, despues, "estatus", ETIQUETA_ESTATUS) : null;
            return { titulo: "Revisión de la constancia fiscal", detalle: [textoResultado, estados].filter(Boolean).join(" · ") || null };
        }
        case ACCION_CSF_DESCARGADA:
            return { titulo: "Descarga de la constancia fiscal", detalle: null };
        default:
            return { titulo: "Constancia fiscal borrada", detalle: "No se envió a revisión en 30 días." };
    }
}

export async function historialEmpresa(empresaId: number): Promise<RegistroHistorialEmpresa[]> {
    const registros = await prisma.bitacoraAdmin.findMany({
        where: { objetivoTipo: OBJETIVO_EMPRESA, objetivoId: empresaId, accion: { in: ACCIONES_HISTORIAL } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: LIMITE_HISTORIAL_EMPRESA,
        select: {
            id: true, createdAt: true, accion: true, actorTipo: true, actorNombre: true, motivo: true, antes: true, despues: true,
            admin: { select: { nombre: true, apellidoPaterno: true } },
        },
    });
    return registros.map((r) => ({
        id: r.id,
        fecha: r.createdAt,
        quien: quienEnBitacora(r),
        ...describir(r.accion, r.antes, r.despues),
        motivo: r.motivo,
    }));
}
