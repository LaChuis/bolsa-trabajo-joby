// Utilidades de servidor de los registros pendientes. NO lleva "use server": no son endpoints, las
// usan las acciones de registro (mismo patrón que `perfil/_shared.ts`).
import type { User } from "@prisma/client";
import { comprobarCredenciales } from "@/lib/auth/credenciales";
import { ipDeLaPeticion } from "@/lib/auth/conexion";
import { establecerAccesoPendiente } from "@/lib/registro/accesoPendiente";
import { codigoUtilizable, reenviarCodigo } from "@/lib/registro/codigoVerificacion";
import { CORREO_YA_REGISTRADO, rutaPantallaCodigo } from "@/lib/registro/registroPendiente";

export type ResultadoRegistro =
    | { success: true; redirect: string; error?: undefined }
    | { success: false; error: string; redirect?: undefined };

/** Tras crear el registro, este navegador queda con acceso a su pantalla del código (HZ-93). */
export async function establecerCookieRegistroPendiente(usuario: Pick<User, "id" | "correo">) {
    await establecerAccesoPendiente(usuario);
}

/**
 * Volver a registrarse con el correo de un registro pendiente no cambia su contraseña ni sus datos
 * (RN-CTA-06). Con la misma contraseña, lleva a la pantalla del código: si el código ya no sirve, pide
 * uno nuevo con la espera de reenvío vigente, y el correo siempre va al dueño de ese registro. Con otra
 * contraseña (o con el login bloqueado), dice lo mismo que con una cuenta verificada (HZ-93).
 */
export async function llevarAPantallaDeCodigo(
    pendiente: Pick<User, "correo" | "rol">,
    password: string,
    redirect?: string,
): Promise<ResultadoRegistro> {
    if (pendiente.rol !== "ESTUDIANTE" && pendiente.rol !== "EMPRESA") return { success: false, error: CORREO_YA_REGISTRADO };
    const credenciales = await comprobarCredenciales(pendiente.correo, password, await ipDeLaPeticion());
    if (!credenciales.ok) return { success: false, error: CORREO_YA_REGISTRADO };
    const usuario = credenciales.usuario;

    if (codigoUtilizable(usuario)) {
        await establecerAccesoPendiente(usuario);
        return { success: true, redirect: rutaPantallaCodigo({ status: "already_sent", redirect }) };
    }
    const reenvio = await reenviarCodigo(usuario);
    // Con la espera o los reenvíos agotados, la pantalla del código muestra cuánto falta
    if (!reenvio.ok && !reenvio.tiempo_restante && !reenvio.bloqueado) return { success: false, error: reenvio.error };
    await establecerAccesoPendiente(usuario);
    return { success: true, redirect: rutaPantallaCodigo({ redirect }) };
}
