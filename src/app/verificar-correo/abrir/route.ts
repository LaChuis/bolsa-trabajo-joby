import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_REGISTRO_PENDIENTE, LOGIN_PARA_VERIFICAR, MINUTOS_COOKIE_REGISTRO_PENDIENTE } from "@/lib/registro/registroPendiente";
import { firmarAcceso, registroDelAcceso } from "@/lib/registro/accesoPendiente";

export const dynamic = "force-dynamic";

/**
 * GET /verificar-correo/abrir?token=… — botón del correo de verificación (HZ-93/HZ-95). El enlace va
 * firmado y solo llega al buzón del dueño. Si sigue vigente y el registro sigue pendiente, deja en este
 * navegador la cookie de acceso y abre la pantalla del código. Si no, manda a iniciar sesión.
 */
export async function GET(request: NextRequest) {
    const token = request.nextUrl.searchParams.get("token") ?? "";
    const usuario = token ? await registroDelAcceso(token, "enlace") : null;
    if (!usuario) return NextResponse.redirect(new URL(LOGIN_PARA_VERIFICAR, request.url));

    const respuesta = NextResponse.redirect(new URL("/verificar-correo", request.url));
    respuesta.cookies.set(COOKIE_REGISTRO_PENDIENTE, await firmarAcceso(usuario, "cookie"), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: MINUTOS_COOKIE_REGISTRO_PENDIENTE * 60,
        sameSite: "lax",
        path: "/",
    });
    return respuesta;
}
