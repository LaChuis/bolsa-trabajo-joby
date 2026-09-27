/**
 * Módulo de Pub/Sub en memoria para notificaciones SSE del chat y solicitudes de contacto.
 * 
 * Se almacena en globalThis para garantizar que todas las rutas de API, Server Actions
 * y componentes en Next.js compartan exactamente las mismas instancias de Map en el proceso Node.js.
 */

export type Listener = (secuencia: number) => void;

export type EventoPerfil = {
    tipo: "MENSAJE" | "SOLICITUD" | "SOLICITUD_RESPONDIDA" | "CONVERSACION" | "ACTUALIZAR_BANDEJA";
    conversacionId?: number;
    secuencia?: number;
    solicitudId?: number;
    estatus?: string;
    timestamp?: number;
};

export type ListenerPerfil = (evento: EventoPerfil) => void;

interface GlobalChatPubSub {
    suscriptoresChat?: Map<number, Set<Listener>>;
    suscriptoresPerfil?: Map<number, Set<ListenerPerfil>>;
}

const globalForChat = globalThis as unknown as GlobalChatPubSub;

if (!globalForChat.suscriptoresChat) {
    globalForChat.suscriptoresChat = new Map();
}
if (!globalForChat.suscriptoresPerfil) {
    globalForChat.suscriptoresPerfil = new Map();
}

const suscriptoresChat = globalForChat.suscriptoresChat;
const suscriptoresPerfil = globalForChat.suscriptoresPerfil;

/**
 * Suscribe un listener a los eventos de una conversación específica.
 */
export function suscribirConversacion(conversacionId: number, listener: Listener): () => void {
    if (!suscriptoresChat.has(conversacionId)) {
        suscriptoresChat.set(conversacionId, new Set());
    }
    suscriptoresChat.get(conversacionId)!.add(listener);

    return () => {
        const set = suscriptoresChat.get(conversacionId);
        if (set) {
            set.delete(listener);
            if (set.size === 0) {
                suscriptoresChat.delete(conversacionId);
            }
        }
    };
}

/**
 * Emite un evento de nuevo mensaje a los suscriptores de una conversación.
 */
export function emitirNuevoMensaje(conversacionId: number, secuencia: number): void {
    const listeners = suscriptoresChat.get(conversacionId);
    if (!listeners || listeners.size === 0) return;

    listeners.forEach(fn => {
        try {
            fn(secuencia);
        } catch {
            // Listener ya inactivo
        }
    });
}

/**
 * Suscribe un listener a todos los eventos generales dirigidos a un perfil específico
 * (mensajes entrantes en cualquier chat, invitaciones de contacto recibidas o respondidas).
 */
export function suscribirPerfil(perfilId: number, listener: ListenerPerfil): () => void {
    if (!suscriptoresPerfil.has(perfilId)) {
        suscriptoresPerfil.set(perfilId, new Set());
    }
    suscriptoresPerfil.get(perfilId)!.add(listener);

    return () => {
        const set = suscriptoresPerfil.get(perfilId);
        if (set) {
            set.delete(listener);
            if (set.size === 0) {
                suscriptoresPerfil.delete(perfilId);
            }
        }
    };
}

/**
 * Emite un evento a nivel de perfil de usuario (estudiante o empresa).
 */
export function emitirEventoPerfil(perfilId: number, evento: EventoPerfil): void {
    const listeners = suscriptoresPerfil.get(perfilId);
    if (!listeners || listeners.size === 0) return;

    listeners.forEach(fn => {
        try {
            fn(evento);
        } catch {
            // Listener inactivo
        }
    });
}
