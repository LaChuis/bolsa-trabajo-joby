// RN-EMP-12, RN-EMP-16 (DEC-021, DEC-050): acciones de la bitácora sobre la cuenta de una empresa
// (`objetivoTipo = EMPRESA`). Sin dependencias, para que el historial no arrastre el correo.

export const ACCION_CORREO_CAMBIADO = "EMPRESA_CORREO_CAMBIADO";
export const ACCION_NOMBRE_COMERCIAL_CAMBIADO = "EMPRESA_NOMBRE_COMERCIAL_CAMBIADO";
export const ACCION_CSF_REVISADA = "CSF_REVISADA";
export const ACCION_CSF_DESCARGADA = "CSF_DESCARGADA";
export const ACCION_CSF_BORRADA_SIN_ENVIAR = "CSF_BORRADA_SIN_ENVIAR";
