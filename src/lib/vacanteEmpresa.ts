import type { Prisma } from "@prisma/client";

/**
 * DTO mínimo para el módulo Empresa: lo que listados, tarjetas, modales y el
 * formulario necesitan. Sin `updatedAt` ni documentos (las vacantes no los tienen).
 */
export const seleccionVacanteEmpresa = {
    id: true,
    empresaId: true,
    titulo: true,
    descripcion: true,
    tipo_contrato: true,
    modalidad: true,
    estado: true,
    municipio: true,
    horario: true,
    habilidades_req: true,
    idiomas_req: true,
    sueldo_min: true,
    sueldo_max: true,
    numPosiciones: true,
    estatus: true,
    fecha_limite: true,
    cerrada_en: true,
    procesoConcluidoAt: true,
    causaConclusion: true,
    createdAt: true,
    _count: { select: { postulaciones: true } },
} satisfies Prisma.VacanteSelect;

export type VacanteEmpresaDTO = Prisma.VacanteGetPayload<{
    select: typeof seleccionVacanteEmpresa;
}>;
