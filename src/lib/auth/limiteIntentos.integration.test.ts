// @vitest-environment node
// Prueba contra PostgreSQL de verdad: los contadores y los intentos del código deben ser atómicos con
// peticiones en paralelo (RN-CTA-18, RN-CTA-04). Solo corre con JOBY_TEST_DATABASE_URL apuntando a una
// base de prueba local (`joby_test_*`, puerto distinto de 5432) con las migraciones aplicadas.
import type { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 30000, hookTimeout: 30000 });

const runtime = vi.hoisted(() => {
    const elegida = process.env.JOBY_TEST_DATABASE_URL;
    if (!elegida) return { url: undefined as string | undefined, client: undefined as PrismaClient | undefined };
    const url = new URL(elegida);
    const base = decodeURIComponent(url.pathname.slice(1));
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !local || !/^\d+$/.test(url.port) ||
        Number(url.port) === 5432 || !/^joby_test_[a-zA-Z0-9_]+$/.test(base)) {
        throw new Error("JOBY_TEST_DATABASE_URL insegura: se necesita una base joby_test_* local en un puerto de prueba.");
    }
    url.searchParams.set("connection_limit", "20");
    return { url: url.toString(), client: undefined as PrismaClient | undefined };
});

vi.mock("@/lib/prisma", async () => {
    const { PrismaClient } = await import("@prisma/client");
    if (!runtime.url) return { prisma: undefined };
    runtime.client = new PrismaClient({ datasources: { db: { url: runtime.url } } });
    return { prisma: runtime.client };
});
vi.mock("@/lib/mail", () => ({ sendEmail: vi.fn(async () => ({ success: true })) }));
vi.mock("@/lib/registro/accesoPendiente", () => ({ crearEnlaceVerificacion: vi.fn(async () => "http://localhost/enlace") }));

import {
    NIVEL_CONEXION, borrarContadoresVencidos, claveConexion, consultarBloqueoLogin, quitarBloqueosLogin, registrarFalloLogin, sumarFallo,
} from "./limiteIntentos";
import { comprobarCodigo } from "@/lib/registro/codigoVerificacion";

const CORREO = "integracion-kan52@utchetumal.edu.mx";
const IP = "198.51.100.23";

describe.skipIf(!runtime.url)("límite de intentos en PostgreSQL (RN-CTA-18, RN-CTA-04)", () => {
    const db = () => runtime.client!;

    beforeEach(async () => {
        await db().contadorIntentos.deleteMany({ where: { correo: CORREO } });
        await db().user.deleteMany({ where: { correo: CORREO } });
    });
    afterAll(async () => {
        await db().contadorIntentos.deleteMany({ where: { correo: CORREO } });
        await db().user.deleteMany({ where: { correo: CORREO } });
        await db().$disconnect();
    });

    it("RN-CTA-18 20 fallos en paralelo cuentan 20 y el bloqueo se pone una sola vez", async () => {
        const clave = claveConexion(CORREO, IP);
        const resultados = await Promise.all(Array.from({ length: 20 }, () => sumarFallo(clave, CORREO, NIVEL_CONEXION)));
        expect(resultados.filter(Boolean)).toHaveLength(1);
        const fila = await db().contadorIntentos.findUniqueOrThrow({ where: { clave } });
        expect(fila.intentos).toBe(20);
        expect(fila.bloqueadoHasta!.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
        expect(await consultarBloqueoLogin(CORREO, IP)).toMatchObject({ nivel: "conexion" });
        expect(await consultarBloqueoLogin(CORREO, "198.51.100.24")).toBeNull();
    });

    it("RN-CTA-18 30 fallos de la cuenta desde muchas conexiones la bloquean y avisan una sola vez", async () => {
        const resultados = await Promise.all(Array.from({ length: 30 }, (_, i) => registrarFalloLogin(CORREO, `198.51.100.${100 + i}`)));
        expect(resultados.filter((r) => r.cuentaRecienBloqueada)).toHaveLength(1);
        expect(await consultarBloqueoLogin(CORREO, "203.0.113.200")).toMatchObject({ nivel: "cuenta" });
    });

    it("RN-CTA-18 cuando pasa la ventana, el contador vuelve a 1", async () => {
        const clave = claveConexion(CORREO, IP);
        const hace = new Date(Date.now() - 16 * 60_000);
        await db().contadorIntentos.create({ data: { clave, correo: CORREO, intentos: 9, ventanaInicio: hace, vence: new Date(Date.now() + 60_000) } });
        expect(await sumarFallo(clave, CORREO, NIVEL_CONEXION)).toBe(false);
        expect((await db().contadorIntentos.findUniqueOrThrow({ where: { clave } })).intentos).toBe(1);
    });

    it("RN-CTA-18 restablecer la contraseña quita los bloqueos y la tarea diaria borra lo vencido", async () => {
        await Promise.all(Array.from({ length: 10 }, () => registrarFalloLogin(CORREO, IP)));
        expect(await consultarBloqueoLogin(CORREO, IP)).not.toBeNull();
        await quitarBloqueosLogin(CORREO);
        expect(await consultarBloqueoLogin(CORREO, IP)).toBeNull();

        await registrarFalloLogin(CORREO, IP);
        expect(await borrarContadoresVencidos(new Date(Date.now() + 3 * 60 * 60_000))).toBeGreaterThanOrEqual(2);
        expect(await db().contadorIntentos.count({ where: { correo: CORREO } })).toBe(0);
    });

    it("RN-CTA-04 10 intentos del código en paralelo: solo pasan 5 y luego ni el correcto sirve", async () => {
        const usuario = await db().user.create({ data: {
            correo: CORREO, password_hash: "solo-prueba", otpCode: "123456", otpExpiresAt: new Date(Date.now() + 10 * 60_000),
        } });
        const resultados = await Promise.all(Array.from({ length: 10 }, () => comprobarCodigo(usuario, "000000")));
        expect(resultados.filter((r) => !r.ok && r.incorrecto)).toHaveLength(4);
        expect(resultados.filter((r) => !r.ok && r.agotado)).toHaveLength(6);
        expect((await db().user.findUniqueOrThrow({ where: { id: usuario.id } })).intentos_otp_fallidos).toBe(5);

        expect(await comprobarCodigo(usuario, "123456")).toMatchObject({ ok: false, agotado: true });
        expect((await db().user.findUniqueOrThrow({ where: { id: usuario.id } })).verifiedAt).toBeNull();
    });

    it("RN-CTA-04 con el código correcto dentro de los 5 intentos, verifica la cuenta", async () => {
        const usuario = await db().user.create({ data: {
            correo: CORREO, password_hash: "solo-prueba", otpCode: "123456", otpExpiresAt: new Date(Date.now() + 10 * 60_000),
        } });
        await comprobarCodigo(usuario, "000000");
        expect(await comprobarCodigo(usuario, "123456")).toEqual({ ok: true });
        const verificada = await db().user.findUniqueOrThrow({ where: { id: usuario.id } });
        expect(verificada).toMatchObject({ otpCode: null, intentos_otp_fallidos: 0 });
        expect(verificada.verifiedAt).not.toBeNull();
    });
});
