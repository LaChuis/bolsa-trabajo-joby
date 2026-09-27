import type { Prisma } from "@prisma/client";
import { TipoNotificacion } from "@prisma/client";

export interface CrearNotificacionInput {
    usuarioId: number;
    tipo: TipoNotificacion;
    titulo: string;
    mensaje: string;
    enlace?: string;
    datos?: Prisma.InputJsonValue;
    actorPerfilId?: number;
}

type TxClient = Prisma.TransactionClient;

interface VentanaNotificacion {
    notificacionId: number;
    contador: number;
    expiraEnMs: number;
}

const VENTANA_MS = 5 * 60 * 1000;
const MAX_AGRUPADO = 50;
const LIMPIEZA_INTERVALO_MS = 10 * 60 * 1000;

const ventanas = new Map<string, VentanaNotificacion>();

function claveVentana(usuarioId: number, tipo: TipoNotificacion, recursoId: string): string {
    return `${usuarioId}:${tipo}:${recursoId}`;
}

function limpiarVentanasExpiradas() {
    const ahora = Date.now();
    for (const [clave, ventana] of ventanas) {
        if (ventana.expiraEnMs <= ahora) {
            ventanas.delete(clave);
        }
    }
}

let ultimaLimpieza = Date.now();
function limpiarSiNecesario() {
    if (Date.now() - ultimaLimpieza > LIMPIEZA_INTERVALO_MS) {
        ultimaLimpieza = Date.now();
        limpiarVentanasExpiradas();
    }
}

export function extraerRecursoId(tipo: TipoNotificacion, datos: any): string | null {
    if (!datos || typeof datos !== "object") return null;
    switch (tipo) {
        case "REACCION_PUBLICACION":
        case "COMENTARIO_PUBLICACION":
        case "RESPUESTA_COMENTARIO":
        case "COMPARTO_PUBLICACION":
            return typeof datos.publicacionId === "number" ? `p${datos.publicacionId}` : null;
        case "SOLICITUD_SEGUIMIENTO":
            return typeof datos.solicitantePerfilId === "number" ? `s${datos.solicitantePerfilId}` : null;
        case "SOLICITUD_SEGUIMIENTO_ACEPTADA":
            return typeof datos.receptorPerfilId === "number" ? `a${datos.receptorPerfilId}` : null;
        default:
            return null;
    }
}

function mensajeAgrupado(tipo: TipoNotificacion, contador: number): string {
    switch (tipo) {
        case "REACCION_PUBLICACION":
            return `${contador} ${contador === 1 ? "persona reaccionó" : "personas reaccionaron"} a tu publicación.`;
        case "COMENTARIO_PUBLICACION":
            return `${contador} ${contador === 1 ? "comentario nuevo" : "comentarios nuevos"} en tu publicación.`;
        case "RESPUESTA_COMENTARIO":
            return `${contador} ${contador === 1 ? "respuesta nueva" : "respuestas nuevas"} a tu comentario.`;
        case "COMPARTO_PUBLICACION":
            return `Tu publicación fue compartida ${contador} ${contador === 1 ? "vez" : "veces"}.`;
        case "SOLICITUD_SEGUIMIENTO":
            return `Tienes ${contador} ${contador === 1 ? "solicitud de seguimiento" : "solicitudes de seguimiento"}.`;
        case "SOLICITUD_SEGUIMIENTO_ACEPTADA":
            return `${contador} ${contador === 1 ? "solicitud aceptada" : "solicitudes aceptadas"}.`;
        default:
            return `${contador} eventos nuevos.`;
    }
}

function tituloAgrupado(tipo: TipoNotificacion, contador: number): string {
    if (contador <= 1) {
        switch (tipo) {
            case "REACCION_PUBLICACION": return "Nueva reacción en tu publicación";
            case "COMENTARIO_PUBLICACION": return "Nuevo comentario en tu publicación";
            case "RESPUESTA_COMENTARIO": return "Nueva respuesta a tu comentario";
            case "COMPARTO_PUBLICACION": return "Compartieron tu publicación";
            case "SOLICITUD_SEGUIMIENTO": return "Nueva solicitud de seguimiento";
            case "SOLICITUD_SEGUIMIENTO_ACEPTADA": return "Tu solicitud fue aceptada";
            default: return "Notificación";
        }
    }
    switch (tipo) {
        case "REACCION_PUBLICACION": return `Reacciones en tu publicación (${contador})`;
        case "COMENTARIO_PUBLICACION": return `Comentarios en tu publicación (${contador})`;
        case "RESPUESTA_COMENTARIO": return `Respuestas a tu comentario (${contador})`;
        case "COMPARTO_PUBLICACION": return `Compartidos de tu publicación (${contador})`;
        case "SOLICITUD_SEGUIMIENTO": return `Solicitudes de seguimiento (${contador})`;
        case "SOLICITUD_SEGUIMIENTO_ACEPTADA": return `Solicitudes aceptadas (${contador})`;
        default: return `${contador} notificaciones`;
    }
}

async function incrementarRevision(tx: TxClient, usuarioId: number): Promise<void> {
    await tx.bandejaEstado.upsert({
        where: { usuarioId },
        create: { usuarioId, revision: BigInt(1) },
        update: { revision: { increment: BigInt(1) } },
    });
}

/**
 * Crea una notificación con anti-spam por agregación temporal.
 * Si ya existe una notificación reciente (< 5 min) del mismo tipo y recurso
 * para el mismo usuario, se actualiza incrementando el contador en lugar de
 * crear una nueva fila. Esto evita el efecto "spam" cuando una publicación
 * recibe muchas reacciones rápidas.
 */
export async function crearNotificacion(
    tx: TxClient,
    input: CrearNotificacionInput
) {
    limpiarSiNecesario();
    const recursoId = extraerRecursoId(input.tipo, input.datos);
    const esAgrupable = recursoId !== null;

    if (esAgrupable) {
        const clave = claveVentana(input.usuarioId, input.tipo, recursoId!);
        const ventanaExistente = ventanas.get(clave);
        const ahora = Date.now();

        if (ventanaExistente && ventanaExistente.expiraEnMs > ahora) {
            const nuevoContador = Math.min(ventanaExistente.contador + 1, MAX_AGRUPADO);
            const datosActualizados = {
                ...((input.datos as object | undefined) ?? {}),
                conteo: nuevoContador,
                ultimoActorPerfilId: input.actorPerfilId ?? null,
            };
            const notificacionActualizada = await tx.notificacion.update({
                where: { id: ventanaExistente.notificacionId },
                data: {
                    titulo: tituloAgrupado(input.tipo, nuevoContador),
                    mensaje: mensajeAgrupado(input.tipo, nuevoContador),
                    datos: datosActualizados as Prisma.InputJsonValue,
                    leidaAt: null,
                },
            });
            ventanas.set(clave, {
                notificacionId: ventanaExistente.notificacionId,
                contador: nuevoContador,
                expiraEnMs: ventanaExistente.expiraEnMs,
            });
            await incrementarRevision(tx, input.usuarioId);
            return notificacionActualizada;
        }
    }

    const notificacion = await tx.notificacion.create({
        data: {
            usuarioId: input.usuarioId,
            tipo: input.tipo,
            titulo: input.titulo,
            mensaje: input.mensaje,
            enlace: input.enlace ?? null,
            datos: (input.datos ?? undefined) as Prisma.InputJsonValue,
            actorPerfilId: input.actorPerfilId ?? null,
        },
    });

    if (esAgrupable) {
        ventanas.set(claveVentana(input.usuarioId, input.tipo, recursoId!), {
            notificacionId: notificacion.id,
            contador: 1,
            expiraEnMs: Date.now() + VENTANA_MS,
        });
    }
    await incrementarRevision(tx, input.usuarioId);
    return notificacion;
}

export async function crearNotificacionesEnLote(
    tx: TxClient,
    inputs: CrearNotificacionInput[]
): Promise<void> {
    for (const input of inputs) {
        await crearNotificacion(tx, input);
    }
}

export function _resetearAgregadorParaTests(): void {
    ventanas.clear();
    ultimaLimpieza = Date.now();
}
