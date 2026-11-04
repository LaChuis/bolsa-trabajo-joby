import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
    findUser: vi.fn(),
    cookieGet: vi.fn(),
    redirect: vi.fn((destino: string) => { throw new Error(`NEXT_REDIRECT:${destino}`); }),
}));

vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUser } } }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: mocks.cookieGet })) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("./OTPClient", () => ({ default: () => null }));

import VerificarCorreoPage from "./page";
import { middleware } from "@/middleware";
import { GET as limpiarCookie } from "./limpiar/route";

const ANA = "ana@utchetumal.edu.mx";
const verificada = { ultimo_reenvio_at: null, intentos_reenvio: 0, verifiedAt: new Date("2026-11-03T12:00:00Z") };
const pendiente = { ultimo_reenvio_at: null, intentos_reenvio: 0, verifiedAt: null };

async function abrirPagina(params: Record<string, string>) {
    try {
        return { pagina: await VerificarCorreoPage({ searchParams: Promise.resolve(params) }) };
    } catch (error) {
        return { redirige: (error as Error).message.replace("NEXT_REDIRECT:", "") };
    }
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.cookieGet.mockReturnValue(undefined);
});

describe("/verificar-correo con una cookie que ya no aplica (HZ-14)", () => {
    it("con un correo ya verificado, manda a limpiar la cookie y conserva la página de origen", async () => {
        mocks.findUser.mockResolvedValue(verificada);
        expect(await abrirPagina({ email: ANA, desde: "/registro?tipo=empresa" })).toEqual({
            redirige: "/verificar-correo/limpiar?desde=%2Fregistro%3Ftipo%3Dempresa",
        });
    });

    it("con un correo que no existe, también", async () => {
        mocks.findUser.mockResolvedValue(null);
        expect(await abrirPagina({ email: "noexiste@utchetumal.edu.mx" })).toEqual({ redirige: "/verificar-correo/limpiar" });
    });

    it("con un registro pendiente muestra la pantalla del código y busca el correo en minúsculas", async () => {
        mocks.findUser.mockResolvedValue(pendiente);
        const resultado = await abrirPagina({ email: "Ana@UTChetumal.edu.mx" });
        expect(resultado.redirige).toBeUndefined();
        expect(mocks.findUser).toHaveBeenCalledWith(expect.objectContaining({ where: { correo: ANA } }));
    });

    it.each(["/", "/login", "/registro"])("HZ-14 con la cookie de un correo verificado, %s termina cargando normal", async (ruta) => {
        mocks.findUser.mockResolvedValue(verificada);
        let cookie: string | undefined = ANA;
        let url = new URL(`http://localhost${ruta}`);

        for (let salto = 0; salto < 5; salto++) {
            const encabezados = cookie ? { headers: { cookie: `registro_pendiente=${cookie}` } } : undefined;
            if (url.pathname === "/verificar-correo/limpiar") {
                const respuesta = limpiarCookie(new NextRequest(url, encabezados));
                if (/^registro_pendiente=;/.test(respuesta.headers.get("set-cookie") ?? "")) cookie = undefined;
                url = new URL(respuesta.headers.get("location")!);
                continue;
            }
            if (url.pathname === "/verificar-correo") {
                const { redirige } = await abrirPagina(Object.fromEntries(url.searchParams));
                url = new URL(redirige!, url);
                continue;
            }
            const respuesta = middleware(new NextRequest(url, encabezados));
            const location = respuesta.headers.get("location");
            if (!location) break;
            url = new URL(location);
        }

        expect(url.pathname).toBe(ruta);
        expect(cookie).toBeUndefined();
        expect(middleware(new NextRequest(url)).headers.get("location")).toBeNull();
    });
});
