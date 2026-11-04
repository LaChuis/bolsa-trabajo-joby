/**
 * Fechas de calendario en hora de Chetumal (DEC-061, RN-GEN-04).
 *
 * Módulo mínimo para la tarea diaria (KAN-28): KAN-27 lo extiende y migra el resto del código.
 * Una fecha de calendario es un texto "AAAA-MM-DD"; así se compara y se suma sin depender de la
 * zona horaria del servidor.
 */

export const ZONA_HORARIA_CHETUMAL = "America/Cancun";

/** Fecha de calendario "AAAA-MM-DD". */
export type FechaCalendario = string;

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const FORMATO_FECHA_CALENDARIO = /^(\d{4})-(\d{2})-(\d{2})$/;

const partesEnChetumal = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONA_HORARIA_CHETUMAL,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

const formatoLegible = new Intl.DateTimeFormat("es-MX", {
    timeZone: "UTC", day: "numeric", month: "long", year: "numeric",
});

function leerFecha(fecha: FechaCalendario) {
    const coincidencia = FORMATO_FECHA_CALENDARIO.exec(fecha);
    if (!coincidencia) throw new Error(`Fecha de calendario inválida: ${fecha}`);
    const [, anio, mes, dia] = coincidencia;
    return { anio: Number(anio), mes: Number(mes), dia: Number(dia) };
}

function medianocheUTC(fecha: FechaCalendario): number {
    const { anio, mes, dia } = leerFecha(fecha);
    return Date.UTC(anio, mes - 1, dia);
}

function aFechaCalendario(msUTC: number): FechaCalendario {
    return new Date(msUTC).toISOString().slice(0, 10);
}

function relojEnChetumal(instante: Date) {
    const partes = Object.fromEntries(
        partesEnChetumal.formatToParts(instante).map(({ type, value }) => [type, Number(value)]),
    );
    return {
        anio: partes.year, mes: partes.month, dia: partes.day,
        hora: partes.hour, minuto: partes.minute, segundo: partes.second,
    };
}

/** Fecha de Chetumal en la que cae un instante. */
export function fechaEnChetumal(instante: Date): FechaCalendario {
    const { anio, mes, dia } = relojEnChetumal(instante);
    return aFechaCalendario(Date.UTC(anio, mes - 1, dia));
}

/** Fecha de hoy en Chetumal. */
export function hoyEnChetumal(ahora: Date = new Date()): FechaCalendario {
    return fechaEnChetumal(ahora);
}

export function sumarDias(fecha: FechaCalendario, dias: number): FechaCalendario {
    return aFechaCalendario(medianocheUTC(fecha) + dias * MS_POR_DIA);
}

/** Negativo si `a` es anterior a `b`, cero si son la misma fecha, positivo si es posterior. */
export function compararFechas(a: FechaCalendario, b: FechaCalendario): number {
    return medianocheUTC(a) - medianocheUTC(b);
}

/** Días de calendario de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: FechaCalendario, hasta: FechaCalendario): number {
    return Math.round(compararFechas(hasta, desde) / MS_POR_DIA);
}

/** Convención de DEC-061: un plazo de N días se cumple en la fecha de inicio más N días o después. */
export function plazoCumplido(inicio: FechaCalendario, dias: number, hoy: FechaCalendario): boolean {
    return compararFechas(sumarDias(inicio, dias), hoy) <= 0;
}

/** Instante en que empieza (00:00) una fecha en Chetumal. */
export function inicioDelDiaEnChetumal(fecha: FechaCalendario): Date {
    const medianoche = medianocheUTC(fecha);
    const reloj = relojEnChetumal(new Date(medianoche));
    const relojComoUTC = Date.UTC(reloj.anio, reloj.mes - 1, reloj.dia, reloj.hora, reloj.minuto, reloj.segundo);
    const desfase = relojComoUTC - medianoche;
    return new Date(medianoche - desfase);
}

/**
 * Fecha de calendario de una fecha guardada como medianoche del servidor (`Vacante.fecha_limite`,
 * `vacanteFechaLimite.ts`). En Vercel (UTC) y en equipos de México esa medianoche cae en la misma
 * fecha UTC, así que se lee la parte de fecha en UTC. Si KAN-27 cambia cómo se guarda la fecha
 * límite, debe actualizar esta función y `instanteDeFechaGuardada`.
 */
export function fechaGuardadaComoCalendario(instante: Date): FechaCalendario {
    return aFechaCalendario(instante.getTime());
}

/** Inverso de `fechaGuardadaComoCalendario`: `fecha_limite < instante` equivale a "antes de esa fecha". */
export function instanteDeFechaGuardada(fecha: FechaCalendario): Date {
    return new Date(medianocheUTC(fecha));
}

/** "3 de noviembre de 2026". */
export function formatearFechaCalendario(fecha: FechaCalendario): string {
    return formatoLegible.format(new Date(medianocheUTC(fecha)));
}
