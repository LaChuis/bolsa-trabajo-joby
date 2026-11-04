import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { urlDeLaApp } from "@/lib/urlApp";
import { consultarBloqueoLogin, limpiarFallosConexion, mensajeBloqueo, registrarFalloLogin } from "./limiteIntentos";

// RN-CTA-18 y DEC-075: toda revisión de contraseña pasa por aquí. Son el login de la web y de la app,
// "Reactivar cuenta" y volver a registrarse con el correo de un registro pendiente.

export const CREDENCIALES_INCORRECTAS = "Credenciales incorrectas.";

// Hash bcrypt de relleno, con el mismo costo que los reales: con un correo que no existe también se
// compara una contraseña, así que la respuesta tarda lo mismo y no revela qué correos existen.
const HASH_DE_RELLENO = "$2b$10$XIH0B.mM8XRxGejZFrEStOeJcITlh6RJfNluiO.Yu.wQM0XclltUO";

export type UsuarioConPerfiles = Prisma.UserGetPayload<{ include: { estudiante: true; empresa: true } }>;

export type ResultadoCredenciales =
    | { ok: true; usuario: UsuarioConPerfiles }
    | { ok: false; motivo: "credenciales" | "bloqueo"; error: string };

/**
 * Revisa el correo (ya normalizado) y la contraseña con el límite de intentos.
 * - Mientras hay un bloqueo, ni la contraseña correcta entra.
 * - Un correo inexistente y una contraseña incorrecta dan el mismo mensaje y cuentan igual.
 * - Un acierto borra el contador de su conexión.
 * - El fallo que bloquea la cuenta avisa al dueño por correo, una sola vez.
 */
export async function comprobarCredenciales(correo: string, password: string, ip: string): Promise<ResultadoCredenciales> {
    const ahora = new Date();
    const bloqueo = await consultarBloqueoLogin(correo, ip, ahora);
    if (bloqueo) return { ok: false, motivo: "bloqueo", error: mensajeBloqueo(bloqueo, ahora) };

    const usuario = await prisma.user.findUnique({
        where: { correo },
        include: { estudiante: true, empresa: true },
    });
    const coincide = await bcrypt.compare(password, usuario?.password_hash ?? HASH_DE_RELLENO);
    if (usuario && coincide) {
        await limpiarFallosConexion(correo, ip);
        return { ok: true, usuario };
    }

    const { cuentaRecienBloqueada } = await registrarFalloLogin(correo, ip, ahora);
    if (cuentaRecienBloqueada && usuario) await avisarBloqueoAlDueno(usuario.correo);
    return { ok: false, motivo: "credenciales", error: CREDENCIALES_INCORRECTAS };
}

// Texto provisional, por confirmar con el PM (KAN-52).
async function avisarBloqueoAlDueno(correo: string): Promise<void> {
    console.warn(`[login] Cuenta bloqueada 1 hora por intentos fallidos: ${correo.replace(/^(.).*@/, "$1***@")}`);
    try {
        const envio = await sendEmail({
            to: correo,
            subject: "Intentos de inicio de sesión en tu cuenta - Joby",
            title: "Bloqueamos el acceso a tu cuenta por 1 hora",
            message:
                "Alguien intentó entrar a tu cuenta de Joby muchas veces con una contraseña incorrecta, así que " +
                "bloqueamos el acceso por 1 hora.\n\nSi no fuiste tú, cambia tu contraseña. Si fuiste tú, espera " +
                "una hora o restablece tu contraseña para entrar ahora.",
            buttonText: "Cambiar mi contraseña",
            buttonUrl: `${urlDeLaApp()}/recuperar-contrasena`,
            type: "WARNING",
        });
        if (!envio.success) console.error("[login] No se pudo avisar del bloqueo:", envio.error);
    } catch (error) {
        console.error("[login] No se pudo avisar del bloqueo:", error);
    }
}
