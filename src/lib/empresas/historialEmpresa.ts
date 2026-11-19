import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTOR_EMPRESA, ACTOR_SISTEMA, OBJETIVO_EMPRESA } from "@/lib/cuentas/bitacora";
import {
    ACCION_CORREO_CAMBIADO, ACCION_CSF_BORRADA_SIN_ENVIAR, ACCION_CSF_DESCARGADA, ACCION_CSF_REVISADA, ACCION_NOMBRE_COMERCIAL_CAMBIADO,
} from "./accionesBitacora";

// RN-EMP-12, RN-EMP-16 (DEC-021, DEC-050): el historial de la cuenta de una empresa, para su ficha en el panel.
// Vive en la bitácora (`BitacoraAdmin`): no se sobrescribe. KAN-47 hará la pantalla de toda la bitácora.

const ACCIONES_HISTORIAL = [
    ACCION_CORREO_CAMBIADO, ACCION_NOMBRE_COMERCIAL_CAMBIADO, ACCION_CSF_REVISADA, ACCION_CSF_DESCARGADA, ACCION_CSF_BORRADA_SIN_ENVIAR,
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

/** Texto provisional (fila 13 de «Detalles por definir»). */
function describir(accion: string, antes: Prisma.JsonValue | null, despues: Prisma.JsonValue | null) {
    switch (accion) {
        case ACCION_CORREO_CAMBIADO:
            return { titulo: "Cambio de correo", detalle: `${campo(antes, "correo") ?? "—"} → ${campo(despues, "correo") ?? "—"}` };
        case ACCION_NOMBRE_COMERCIAL_CAMBIADO:
            return { titulo: "Cambio de nombre comercial", detalle: `${campo(antes, "nombreComercial") ?? "—"} → ${campo(despues, "nombreComercial") ?? "—"}` };
        case ACCION_CSF_REVISADA: {
            const resultado = campo(despues, "resultado");
            return { titulo: "Revisión de la constancia fiscal", detalle: resultado ? (RESULTADO_CSF[resultado] ?? resultado) : null };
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
            id: true, createdAt: true, accion: true, actorTipo: true, motivo: true, antes: true, despues: true,
            admin: { select: { nombre: true, apellidoPaterno: true } },
        },
    });
    return registros.map((r) => ({
        id: r.id,
        fecha: r.createdAt,
        quien: r.admin ? `${r.admin.nombre} ${r.admin.apellidoPaterno}`
            : r.actorTipo === ACTOR_EMPRESA ? "La empresa"
                : r.actorTipo === ACTOR_SISTEMA ? "Sistema" : "Un admin que ya no existe",
        ...describir(r.accion, r.antes, r.despues),
        motivo: r.motivo,
    }));
}
