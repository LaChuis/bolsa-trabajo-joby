import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

const ANA = "ana@utchetumal.edu.mx";

function peticion(ruta: string, cookie?: string) {
    return new NextRequest(`http://localhost${ruta}`, cookie ? { headers: { cookie: `registro_pendiente=${cookie}` } } : undefined);
}

describe("middleware de registro pendiente (HZ-14)", () => {
    it.each([
        ["/", "%2F"],
        ["/login", "%2Flogin"],
        ["/registro?tipo=empresa", "%2Fregistro%3Ftipo%3Dempresa"],
    ])("con la cookie, manda %s a verificar y recuerda la página de origen", (ruta, desde) => {
        const respuesta = middleware(peticion(ruta, ANA));
        expect(respuesta.status).toBe(307);
        const destino = new URL(respuesta.headers.get("location")!);
        expect(destino.pathname).toBe("/verificar-correo");
        expect(destino.searchParams.get("email")).toBe(ANA);
        expect(destino.search).toContain(`desde=${desde}`);
    });

    it("conserva el redirect de /login para después de verificar", () => {
        const respuesta = middleware(peticion("/login?redirect=%2Fvacantes%2F5", ANA));
        const destino = new URL(respuesta.headers.get("location")!);
        expect(destino.searchParams.get("redirect")).toBe("/vacantes/5");
        expect(destino.searchParams.get("desde")).toBe("/login?redirect=%2Fvacantes%2F5");
    });

    it("sin la cookie, /, /login y /registro cargan normal", () => {
        for (const ruta of ["/", "/login", "/registro"]) {
            expect(middleware(peticion(ruta)).headers.get("location")).toBeNull();
        }
    });
});
