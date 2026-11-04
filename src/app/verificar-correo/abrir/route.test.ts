import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ registroDelAcceso: vi.fn(), firmarAcceso: vi.fn() }));

vi.mock("@/lib/registro/accesoPendiente", () => ({ registroDelAcceso: mocks.registroDelAcceso, firmarAcceso: mocks.firmarAcceso }));

import { GET } from "./route";

beforeEach(() => {
    vi.resetAllMocks();
    mocks.firmarAcceso.mockResolvedValue("cookie-firmada");
});

function abrir(consulta: string) {
    return GET(new NextRequest(`http://localhost/verificar-correo/abrir${consulta}`));
}

describe("GET /verificar-correo/abrir — botón del correo (HZ-93, HZ-95)", () => {
    it("HZ-93 con el enlace vigente, deja la cookie de acceso en este navegador y abre la pantalla del código", async () => {
        mocks.registroDelAcceso.mockResolvedValue({ id: 3, correo: "ana@utchetumal.edu.mx" });
        const respuesta = await abrir("?token=enlace-firmado");
        expect(mocks.registroDelAcceso).toHaveBeenCalledWith("enlace-firmado", "enlace");
        expect(new URL(respuesta.headers.get("location")!).pathname).toBe("/verificar-correo");
        expect(new URL(respuesta.headers.get("location")!).search).toBe("");
        expect(respuesta.cookies.get("registro_pendiente")).toMatchObject({ value: "cookie-firmada", httpOnly: true, maxAge: 900 });
    });

    it.each(["", "?token=", "?token=vencido-o-falso"])("HZ-95 sin un enlace válido (%s) pide iniciar sesión y no deja cookie", async (consulta) => {
        mocks.registroDelAcceso.mockResolvedValue(null);
        const respuesta = await abrir(consulta);
        const destino = new URL(respuesta.headers.get("location")!);
        expect(`${destino.pathname}${destino.search}`).toBe("/login?aviso=verificar");
        expect(respuesta.cookies.get("registro_pendiente")).toBeUndefined();
    });
});
