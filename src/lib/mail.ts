import { armarCorreo, enlaceDeJoby, type TipoCorreo } from "@/lib/correo/plantilla"
import { enviarConZeptoMail, type ResultadoEnvio } from "@/lib/correo/zeptomail"

// Único camino de los correos de Joby (RN-NOT-01, KAN-29): plantilla escapada (HZ-71) y envío por ZeptoMail
// (DEC-066). No crea ningún cliente al cargar el módulo, así que `next build` no necesita la clave (HZ-87).

interface MailOptions {
    to: string
    subject: string
    title: string
    message: string
    buttonText?: string
    buttonUrl?: string
    /** Código de verificación: va en un recuadro grande, debajo del mensaje. */
    codigo?: string
    /** Texto chico debajo del código, por ejemplo cuándo vence y «Si no fuiste tú». */
    nota?: string
    type?: TipoCorreo
    /** Clave antiduplicados de ZeptoMail: el mismo correo reintentado dentro de 24 horas no sale dos veces. */
    idempotencyKey?: string
}

export const FALTA_CLAVE_CORREO =
    "Falta ZEPTOMAIL_TOKEN: Joby no puede enviar correos. Defínela en las variables de entorno (ver .env.example)."

export async function sendEmail({
    to,
    subject,
    title,
    message,
    buttonText,
    buttonUrl,
    codigo,
    nota,
    type = "INFO",
    idempotencyKey,
}: MailOptions): Promise<ResultadoEnvio> {
    try {
        const enlace = buttonUrl ? enlaceDeJoby(buttonUrl) : null
        // HZ-71: un botón que no lleva a Joby no sale; el correo se manda sin él
        if (buttonUrl && !enlace) console.warn("[correo] Se quitó un botón que no lleva a Joby:", { subject })
        const { html, texto } = armarCorreo({
            title, message, codigo, nota, type,
            buttonText: enlace ? buttonText : undefined,
            buttonUrl: enlace ?? undefined,
        })

        const token = process.env.ZEPTOMAIL_TOKEN?.trim()
        if (!token) {
            if (process.env.NODE_ENV === "production") {
                console.error(`[correo] ${FALTA_CLAVE_CORREO}`)
                return { success: false, error: FALTA_CLAVE_CORREO }
            }
            // En local, sin clave, el correo se muestra en la terminal: así se ve el código de verificación
            console.info(`[correo] Sin ZEPTOMAIL_TOKEN, no se envió. Para: ${to} · Asunto: ${subject}\n${texto}`)
            return { success: true, id: undefined }
        }

        // El asunto puede llevar texto de una empresa (nombre comercial, título de la vacante): va en una sola línea
        const asunto = subject.replace(/[\r\n\t]+/g, " ").trim()
        const resultado = await enviarConZeptoMail({ to, subject: asunto, html, texto, idempotencyKey }, token)
        if (!resultado.success) console.error("[correo] No se pudo enviar:", resultado.error)
        return resultado
    } catch (err: unknown) {
        console.error("[correo] Error al enviar:", err)
        return { success: false, error: err instanceof Error ? err.message : "Error al enviar el correo." }
    }
}
