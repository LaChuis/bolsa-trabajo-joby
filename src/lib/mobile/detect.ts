/**
 * Detección del cliente nativo (Capacitor) en server components.
 *
 * En el server de Next.js no tenemos acceso a `Capacitor.isNativePlatform()`
 * (eso solo existe en cliente). Lo que sí podemos hacer es inspeccionar
 * el `User-Agent` que envía el WebView de Capacitor, que incluye la
 * cadena "Capacitor" como parte del header.
 *
 * Útil para construir URLs absolutas correctas cuando la app Capacitor
 * apunta a un server.url (ej: el redirect post-login necesita una ruta
 * absoluta en el deploy, no relativa).
 *
 * Retorna `true` solo cuando el request viene claramente del WebView
 * nativo. En el navegador normal retorna `false`.
 */
import { headers } from "next/headers";

export async function isMobileNativeClient(): Promise<boolean> {
    const h = await headers();
    const ua = h.get("user-agent") ?? "";
    return ua.includes("Capacitor");
}
