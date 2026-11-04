import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatosRegistroEstudiante } from "@/lib/registro/esquemas";
import { AVISO_MATRICULA_PENDIENTE } from "@/lib/registro/registroPendiente";

const mocks = vi.hoisted(() => {
    const tx = {
        $queryRaw: vi.fn(),
        user: { findUnique: vi.fn(), deleteMany: vi.fn() },
        outboxEvento: { updateMany: vi.fn() },
    };
    return {
        tx,
        findUser: vi.fn(), updateUser: vi.fn(), createUser: vi.fn(),
        findEstudiante: vi.fn(), findCarrera: vi.fn(), findUniversidad: vi.fn(),
        transaction: vi.fn(),
        sendEmail: vi.fn(), cookieSet: vi.fn(), cookieDelete: vi.fn(),
        hash: vi.fn(),
    };
});

vi.mock("@/lib/prisma", () => ({ prisma: {
    user: { findUnique: mocks.findUser, update: mocks.updateUser, create: mocks.createUser },
    estudiante: { findUnique: mocks.findEstudiante },
    carrera: { findUnique: mocks.findCarrera },
    universidad: { findFirst: mocks.findUniversidad },
    $transaction: mocks.transaction,
} }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/session", () => ({ createSession: vi.fn() }));
vi.mock("bcryptjs", () => ({ default: { genSalt: vi.fn(async () => "sal"), hash: mocks.hash, compare: vi.fn() } }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ set: mocks.cookieSet, delete: mocks.cookieDelete })) }));
vi.mock("resend", () => ({ Resend: class { emails = { send: vi.fn() }; } }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: vi.fn(async () => null), esRutaInternaPermitida: vi.fn(() => false) }));

import { registrarEstudiante, verificarCorreoDisponibleRegistro } from "./registro";

const ahora = new Date("2026-11-03T12:00:00Z");
const vigente = new Date("2026-11-03T12:10:00Z");
const vencido = new Date("2026-11-03T11:50:00Z");
const DUENA = "duena@utchetumal.edu.mx";

function pendiente(cambios: Record<string, unknown> = {}) {
    return {
        id: 9, correo: DUENA, rol: "ESTUDIANTE", verifiedAt: null, password_hash: "hash-de-la-duena",
        otpCode: "111111", otpExpiresAt: vigente, ultimo_reenvio_at: new Date("2026-11-03T11:30:00Z"), intentos_reenvio: 0,
        ...cambios,
    };
}

function datosEstudiante(cambios: Record<string, unknown> = {}) {
    return {
        correo: "nuevo@utchetumal.edu.mx", password: "OtraClave99", confirmPassword: "OtraClave99",
        nombre: "ana", apellidoPaterno: "pérez", matricula: "2300012345", carreraId: "4",
        estatus_academico: "ACTIVO", periodo_academico: "3", aceptaTerminos: true, aceptaNotificacionesEmpleo: true,
        ...cambios,
    } as DatosRegistroEstudiante;
}

function correosEnviados() {
    return mocks.sendEmail.mock.calls.map(([correo]) => correo.to);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (operacion: (cliente: typeof mocks.tx) => unknown) => operacion(mocks.tx));
    mocks.tx.$queryRaw.mockResolvedValue([]);
    mocks.tx.user.deleteMany.mockResolvedValue({ count: 1 });
    mocks.findUser.mockResolvedValue(null);
    mocks.findEstudiante.mockResolvedValue(null);
    mocks.findCarrera.mockResolvedValue({ id: 4 });
    mocks.findUniversidad.mockResolvedValue({ id: 1 });
    mocks.createUser.mockResolvedValue({ id: 50 });
    mocks.updateUser.mockResolvedValue({});
    mocks.sendEmail.mockResolvedValue({ success: true });
    mocks.hash.mockImplementation(async (password: string) => `hash:${password}`);
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("verificarCorreoDisponibleRegistro (paso 1 de la empresa)", () => {
    it.each(["negocio@gmail.com", "rh@acme.com", "contacto@hotelxcaret.com.mx"])(
        "RN-CTA-02 RN-EMP-02 deja continuar con %s",
        async (correo) => {
            expect(await verificarCorreoDisponibleRegistro(correo)).toEqual({ disponible: true });
            expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo } });
        },
    );

    it("RN-CTA-07 busca el correo sin espacios y en minúsculas", async () => {
        await verificarCorreoDisponibleRegistro("  Negocio@Gmail.COM ");
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: "negocio@gmail.com" } });
    });

    it("RN-CTA-02 no avanza con un correo sin @", async () => {
        expect(await verificarCorreoDisponibleRegistro("negocio.gmail.com")).toEqual({ disponible: false, error: "Correo inválido" });
        expect(mocks.findUser).not.toHaveBeenCalled();
    });

    it("RN-CTA-02 no avanza con un correo ya registrado", async () => {
        mocks.findUser.mockResolvedValue({ ...pendiente(), correo: "negocio@gmail.com", verifiedAt: ahora });
        expect(await verificarCorreoDisponibleRegistro("negocio@gmail.com")).toEqual({
            disponible: false, error: "Este correo ya está registrado en Joby.",
        });
    });
});

describe("registrarEstudiante", () => {
    it("RN-CTA-01 rechaza ana@gmail.com sin tocar la base", async () => {
        const resultado = await registrarEstudiante(datosEstudiante({ correo: "ana@gmail.com" }));
        expect(resultado).toEqual({ success: false, error: expect.stringContaining("Debes usar tu correo institucional @utchetumal.edu.mx") });
        expect(mocks.findUser).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("RN-CTA-07 crea la cuenta con el correo sin espacios y en minúsculas", async () => {
        const resultado = await registrarEstudiante(datosEstudiante({ correo: "  Nuevo@UTChetumal.edu.mx " }));
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=nuevo%40utchetumal.edu.mx" });
        const { data } = mocks.createUser.mock.calls[0][0];
        expect(data).toMatchObject({ correo: "nuevo@utchetumal.edu.mx", password_hash: "hash:OtraClave99", rol: "ESTUDIANTE" });
        expect(data.estudiante.create).toMatchObject({
            nombre: "Ana", apellidoPaterno: "Pérez", matricula: "2300012345", estatus_academico: "ACTIVO",
            periodo_academico: 3, carreraId: 4, universidadId: 1,
        });
        expect(correosEnviados()).toEqual(["nuevo@utchetumal.edu.mx"]);
        expect(mocks.cookieSet).toHaveBeenCalledWith("registro_pendiente", "nuevo@utchetumal.edu.mx", expect.objectContaining({ httpOnly: true, maxAge: 900 }));
    });

    it.each([
        ["una contraseña de 1 carácter", { password: "a" }, "La contraseña debe tener al menos 8 caracteres"],
        ["una matrícula de 3 dígitos", { matricula: "123" }, "La matrícula debe tener exactamente 10 números"],
        ["el estatus INACTIVO", { estatus_academico: "INACTIVO" }, "Selecciona un estatus académico válido"],
        ["ACTIVO sin cuatrimestre", { periodo_academico: undefined }, "Selecciona en qué cuatrimestre estás"],
        ["sin nombre", { nombre: "" }, "Tu nombre es requerido"],
        ["sin carrera", { carreraId: "" }, "Selecciona tu carrera"],
        ["sin aceptar los términos", { aceptaTerminos: false }, "Debes aceptar el Aviso de Privacidad"],
    ])("RN-CTA-07 con %s no crea nada y dice qué falta", async (_caso, cambio, mensaje) => {
        const resultado = await registrarEstudiante(datosEstudiante(cambio));
        expect(resultado.success).toBe(false);
        expect(resultado.error).toContain(mensaje);
        expect(mocks.findUser).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("RN-CTA-07 rechaza una carrera que no existe", async () => {
        mocks.findCarrera.mockResolvedValue(null);
        expect(await registrarEstudiante(datosEstudiante({ carreraId: "999" }))).toEqual({ success: false, error: "Selecciona una carrera válida." });
        expect(mocks.findCarrera).toHaveBeenCalledWith({ where: { id: 999 }, select: { id: true } });
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("RN-CTA-07 un egresado se guarda sin cuatrimestre", async () => {
        await registrarEstudiante(datosEstudiante({ estatus_academico: "EGRESADO", periodo_academico: "5" }));
        expect(mocks.createUser.mock.calls[0][0].data.estudiante.create).toMatchObject({ estatus_academico: "EGRESADO", periodo_academico: null });
    });

    it("RN-CTA-06 registrarse otra vez con el correo de un pendiente no cambia su contraseña ni sus datos", async () => {
        mocks.findUser.mockResolvedValue(pendiente());
        const resultado = await registrarEstudiante(datosEstudiante({ correo: DUENA, nombre: "Intrusa" }));
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=duena%40utchetumal.edu.mx&status=already_sent" });
        expect(mocks.updateUser).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
        expect(mocks.hash).not.toHaveBeenCalled();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 con el código vencido solo le pide un código nuevo al dueño, sin tocar su contraseña", async () => {
        mocks.findUser.mockResolvedValue(pendiente({ otpExpiresAt: vencido }));
        const resultado = await registrarEstudiante(datosEstudiante({ correo: DUENA }));
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=duena%40utchetumal.edu.mx" });
        expect(mocks.updateUser).toHaveBeenCalledOnce();
        expect(Object.keys(mocks.updateUser.mock.calls[0][0].data).sort()).toEqual(
            ["intentos_reenvio", "otpCode", "otpExpiresAt", "ultimo_reenvio_at"],
        );
        expect(correosEnviados()).toEqual([DUENA]);
    });

    it("RN-CTA-06 ignora correoAnterior: no borra el registro pendiente que indique", async () => {
        const resultado = await registrarEstudiante(datosEstudiante({ correoAnterior: DUENA }));
        expect(resultado.success).toBe(true);
        expect(mocks.findUser).toHaveBeenCalledTimes(1);
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { correo: "nuevo@utchetumal.edu.mx" } });
        expect(mocks.transaction).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 DEC-074 con el código vigente, la matrícula de otro registro no continúa ni revela su correo", async () => {
        mocks.findEstudiante.mockResolvedValue({ matricula: "2300012345", usuario: pendiente() });
        const resultado = await registrarEstudiante(datosEstudiante());
        expect(resultado).toEqual({ success: false, error: AVISO_MATRICULA_PENDIENTE });
        expect(JSON.stringify(resultado)).not.toContain("duena");
        expect(mocks.sendEmail).not.toHaveBeenCalled();
        expect(mocks.updateUser).not.toHaveBeenCalled();
        expect(mocks.cookieSet).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("RN-CTA-06 DEC-074 cuando vence su código, la matrícula se libera y el registro nuevo continúa", async () => {
        const anterior = pendiente({ otpExpiresAt: vencido });
        mocks.findEstudiante.mockResolvedValue({ matricula: "2300012345", usuario: anterior });
        mocks.tx.user.findUnique.mockResolvedValue(anterior);
        const resultado = await registrarEstudiante(datosEstudiante());
        expect(resultado).toEqual({ success: true, redirect: "/verificar-correo?email=nuevo%40utchetumal.edu.mx" });
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: {
            id: 9, verifiedAt: null, otpExpiresAt: { equals: vencido, lt: ahora },
        } });
        expect(mocks.createUser).toHaveBeenCalledOnce();
        expect(correosEnviados()).toEqual(["nuevo@utchetumal.edu.mx"]);
    });

    it("RN-CTA-06 DEC-074 un código borrado al vencer también libera la matrícula", async () => {
        const anterior = pendiente({ otpCode: null, otpExpiresAt: null });
        mocks.findEstudiante.mockResolvedValue({ matricula: "2300012345", usuario: anterior });
        mocks.tx.user.findUnique.mockResolvedValue(anterior);
        expect((await registrarEstudiante(datosEstudiante())).success).toBe(true);
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: 9, verifiedAt: null, otpExpiresAt: null } });
        expect(correosEnviados()).toEqual(["nuevo@utchetumal.edu.mx"]);
    });

    it("rechaza la matrícula de un alumno verificado", async () => {
        mocks.findEstudiante.mockResolvedValue({ matricula: "2300012345", usuario: pendiente({ verifiedAt: ahora }) });
        expect(await registrarEstudiante(datosEstudiante())).toEqual({ success: false, error: "Esta matrícula ya está registrada por otro alumno." });
        expect(mocks.createUser).not.toHaveBeenCalled();
    });
});
