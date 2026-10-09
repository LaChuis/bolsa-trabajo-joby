import { ShieldAlert } from "lucide-react";

/**
 * Banner persistente en cada hilo de chat que avisa al estudiante que
 * su conversación puede ser monitoreada por el equipo administrador de
 * Joby. Forma parte del consentimiento informado que el usuario acepta
 * en los Términos y Condiciones.
 *
 * Se muestra en mobile arriba del chat thread. Diseño:
 * - Compacto: 1 línea en pantallas grandes, hasta 3 en chicas.
 * - Color de marca sutil (verde primario con baja opacidad).
 * - Icono de escudo + texto claro y directo.
 *
 * El texto es intencionalmente explícito: cumple con el deber de
 * información de la LFPDPPP y deja claro que el uso indebido tiene
 * consecuencias legales.
 */
export function MobileAlertMonitoreo() {
    return (
        <div
            role="note"
            aria-label="Aviso de monitoreo"
            className="m-alert-monitoreo m-no-tap-highlight mx-2 flex items-start gap-2 px-3 py-2 rounded-xl text-[11px] leading-snug"
        >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
            <p className="flex-1 text-foreground">
                Esta conversación puede ser revisada por el equipo
                administrador de Joby para velar por el uso apropiado. El
                uso indebido puede resultar en sanciones conforme a la
                legislación aplicable.
            </p>
        </div>
    );
}
