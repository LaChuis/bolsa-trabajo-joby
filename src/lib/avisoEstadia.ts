import { TipoContrato } from "@prisma/client";

export type VacanteAvisoEstadia = {
    tipo_contrato: TipoContrato;
};

export function esVacanteEstadiaProfesional(vacante: VacanteAvisoEstadia): boolean {
    return vacante.tipo_contrato === "ESTADIA";
}

export const MENSAJE_AVISO_ESTADIA =
    "Antes de formalizar con la empresa, debes completar los documentos y trámites de estadía. Más información con Vinculación Académica, edificio de biblioteca.";

export const MENSAJE_ETIQUETA_ESTADIA = "Vacante de estadía profesional";
