// Utilidades de servidor de los registros pendientes. NO lleva "use server": no son endpoints, las
// usan las acciones de registro (mismo patrón que `perfil/_shared.ts`).
import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { reenviarOTPAction } from "./auth";
import {
    COOKIE_REGISTRO_PENDIENTE,
    MINUTOS_COOKIE_REGISTRO_PENDIENTE,
    codigoVencido,
} from "@/lib/registro/registroPendiente";

export type ResultadoRegistro =
    | { success: true; redirect: string; error?: undefined }
    | { success: false; error: string; redirect?: undefined };

export async function establecerCookieRegistroPendiente(correo: string) {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_REGISTRO_PENDIENTE, correo, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: MINUTOS_COOKIE_REGISTRO_PENDIENTE * 60,
        sameSite: "lax",
        path: "/",
    });
}

type RegistroPendiente = Pick<User, "correo" | "otpCode" | "otpExpiresAt">;

/**
 * Registrarse otra vez con el correo de un registro pendiente no cambia su contraseña ni sus datos
 * (RN-CTA-06): solo lleva a la pantalla del código. Si el código ya venció, pide uno nuevo con la
 * espera de reenvío vigente; el correo siempre va al dueño de ese registro.
 */
export async function llevarAPantallaDeCodigo(
    pendiente: RegistroPendiente,
    sufijoRedirect = "",
): Promise<ResultadoRegistro> {
    const destino = `/verificar-correo?email=${encodeURIComponent(pendiente.correo)}${sufijoRedirect}`;
    if (pendiente.otpCode && !codigoVencido(pendiente.otpExpiresAt)) {
        await establecerCookieRegistroPendiente(pendiente.correo);
        return { success: true, redirect: `${destino}&status=already_sent` };
    }
    const reenvio = await reenviarOTPAction(pendiente.correo);
    if (reenvio.error) return { success: false, error: reenvio.error };
    return { success: true, redirect: destino };
}
