import { NextResponse } from "next/server";

/**
 * Interruptores de las funciones extra (RN-GEN-01, RN-GEN-02; DEC-058, DEC-060).
 *
 * Solo para el servidor: no se importa desde un componente "use client" (en el navegador estas
 * variables no existen y todo se vería encendido). Las páginas pasan el valor a sus componentes
 * cliente como prop, y las acciones y las APIs lo revisan antes de hacer nada, para que la pantalla
 * y la API nunca se contradigan.
 *
 * Todos vienen encendidos (PM, 2026-11-03): la función se apaga solo con un valor de apagado
 * explícito (`VALORES_APAGADO`, sin distinguir mayúsculas ni espacios). Si la variable no existe,
 * está vacía o tiene cualquier otro valor, la función sigue como hoy.
 *
 * Para agregar un interruptor (por ejemplo, el chat) basta una línea en `VARIABLES_INTERRUPTOR`.
 */

export const VARIABLES_INTERRUPTOR = {
    reloj: "INTERRUPTOR_RELOJ",
    suscripciones: "INTERRUPTOR_SUSCRIPCIONES",
    cvIa: "INTERRUPTOR_CV_IA",
} as const;

export type Interruptor = keyof typeof VARIABLES_INTERRUPTOR;

export const VALORES_APAGADO: readonly string[] = ["false", "0", "off", "no", "apagado"];

export const MENSAJE_FUNCION_APAGADA = "Esta función no está disponible.";

/** `true` salvo que el valor sea uno de `VALORES_APAGADO`. */
export function interpretarInterruptor(valor: string | undefined): boolean {
    if (valor === undefined) return true;
    return !VALORES_APAGADO.includes(valor.trim().toLowerCase());
}

/** Se lee en cada llamada: en Vercel, un cambio de variable se aplica en el siguiente despliegue. */
export function estaEncendido(interruptor: Interruptor): boolean {
    return interpretarInterruptor(process.env[VARIABLES_INTERRUPTOR[interruptor]]);
}

/** Respuesta de una API cuya función está apagada: "no encontrado", como sus páginas. */
export function responderFuncionApagada() {
    return NextResponse.json({ error: MENSAJE_FUNCION_APAGADA }, { status: 404 });
}
