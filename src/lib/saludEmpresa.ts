/**
 * Salud del perfil empresarial post-aprobación.
 *
 * Aplica únicamente a empresas con estatus_verificacion === "APROBADA".
 * Evalúa los campos visibles del perfil público que la empresa puede
 * vaciar/eliminar después de ser aprobada (descripción, logo, fotos).
 */

import type { EstatusEmpresa } from "@prisma/client";

export type NivelSalud = "OPTIMA" | "DEFICIENTE" | "CRITICA";

export type EmpresaParaSalud = {
    estatus_verificacion: EstatusEmpresa;
    descripcion: string | null;
    logo_url: string | null;
    fotos_empresa: string[];
};

export type ResultadoSalud = {
    /** false si la empresa no está aprobada (no aplica salud). */
    aplica: boolean;
    nivel: NivelSalud | null;
    /** Etiquetas legibles de los campos ausentes. */
    faltantes: string[];
    /** Cantidad de campos presentes (0-3). */
    completos: number;
};

export function calcularSaludEmpresa(empresa: EmpresaParaSalud): ResultadoSalud {
    if (empresa.estatus_verificacion !== "APROBADA") {
        return { aplica: false, nivel: null, faltantes: [], completos: 0 };
    }

    const checks = [
        { ok: Boolean(empresa.descripcion), label: "Descripción de la empresa" },
        { ok: Boolean(empresa.logo_url), label: "Logo de la empresa" },
        { ok: empresa.fotos_empresa.length > 0, label: "Fotos de instalaciones" },
    ];

    const completos = checks.filter((c) => c.ok).length;
    const faltantes = checks.filter((c) => !c.ok).map((c) => c.label);
    const nivel: NivelSalud =
        completos === 3 ? "OPTIMA" :
        completos === 2 ? "DEFICIENTE" :
        "CRITICA";

    return { aplica: true, nivel, faltantes, completos };
}
