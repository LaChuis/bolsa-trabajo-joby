import { EstadoCuenta, EstatusPostulacion } from "@prisma/client";

/**
 * RN-POS-15 (DEC-037, DEC-069): la empresa ve el correo y el teléfono del estudiante solo cuando lo seleccionó
 * y mientras su cuenta siga activa. Antes de seleccionar, o con la cuenta dada de baja o desactivada, no.
 * El contacto se lee de la cuenta viva: no va en la copia de la postulación.
 * Solo una empresa aprobada: una suspendida no ve expedientes (DEC-026) y los demás estados los define el
 * ticket 12 (KAN-37), igual que seleccionar.
 */
export function puedeVerContacto(caso: {
    esEmpresaDuena: boolean;
    empresaAprobada: boolean;
    estatus: EstatusPostulacion;
    estadoCuenta: EstadoCuenta | null | undefined;
}): boolean {
    return caso.esEmpresaDuena && caso.empresaAprobada && caso.estatus === EstatusPostulacion.ACEPTADA &&
        caso.estadoCuenta === EstadoCuenta.ACTIVA;
}

/** Texto provisional (KAN-41) cuando el seleccionado no registró teléfono. */
export const SIN_TELEFONO = "No registró teléfono";

/**
 * RN-POS-15: aviso del modal de postular. HZ-103 (PM, 2026-11-12): la empresa ve el CV completo desde que el
 * estudiante postula, con los datos que traiga; Joby no lo modifica. La segunda frase es provisional (KAN-42).
 */
export const AVISO_CONTACTO_AL_POSTULAR =
    "Si la empresa te selecciona, verá tu correo y tu teléfono. Tu CV lo ve desde que te postulas, con los datos que incluya.";
