import type { EstadoCuenta, EstatusEmpresa, Prisma } from "@prisma/client";
import { SELECT_VISIBILIDAD_EMPRESA, USUARIO_NO_DISPONIBLE, empresaVisible } from "./visibilidad";

/** Lo que el historial (postulaciones, estadías, experiencias) muestra de una empresa. */
export const SELECT_EMPRESA_HISTORIAL = {
    id: true,
    nombre_comercial: true,
    logo_url: true,
    ...SELECT_VISIBILIDAD_EMPRESA,
} as const satisfies Prisma.EmpresaSelect;

interface EmpresaLeidaHistorial {
    id: number;
    nombre_comercial: string;
    logo_url: string | null;
    estatus_verificacion: EstatusEmpresa;
    usuario: { estadoCuenta: EstadoCuenta } | null;
}

export interface EmpresaEnHistorial {
    id: number;
    nombre_comercial: string;
    logo_url: string | null;
    estatus_verificacion: EstatusEmpresa;
    /** false: la empresa ya no se muestra (RN-GEN-05); sin nombre, logo ni enlace a su perfil. */
    disponible: boolean;
}

/** RN-GEN-05: en el historial, una empresa que ya no se muestra aparece como "Usuario no disponible", sin logo. */
export function empresaEnHistorial(empresa: EmpresaLeidaHistorial): EmpresaEnHistorial {
    const disponible = empresaVisible(empresa);
    return {
        id: empresa.id,
        nombre_comercial: disponible ? empresa.nombre_comercial : USUARIO_NO_DISPONIBLE,
        logo_url: disponible ? empresa.logo_url : null,
        estatus_verificacion: empresa.estatus_verificacion,
        disponible,
    };
}

/** Lo que `/api/v1` entrega de una empresa en el historial; `disponible: false` le dice a la app que no enlace. */
export function empresaEnHistorialParaApp(empresa: EmpresaLeidaHistorial) {
    const { id, nombre_comercial, logo_url, disponible } = empresaEnHistorial(empresa);
    return { id, nombre_comercial, logo_url, disponible };
}
