import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusAcademico, Prisma } from "@prisma/client";

const mocks = vi.hoisted(() => {
    const tx = {
        $queryRaw: vi.fn(),
        $executeRaw: vi.fn(),
        user: { findUnique: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
        postulacion: { deleteMany: vi.fn() },
        outboxEvento: { updateMany: vi.fn(), create: vi.fn() },
        asignacionPlaza: { findMany: vi.fn(), count: vi.fn() },
        vacante: { updateMany: vi.fn() },
        trabajoCierre: { updateMany: vi.fn() },
        notificacion: { create: vi.fn() },
    };
    return {
        tx, read: vi.fn(), candidates: vi.fn(), create: vi.fn(), matricula: vi.fn(), rfc: vi.fn(),
        session: vi.fn(), email: vi.fn(), compare: vi.fn(), cookieDelete: vi.fn(),
        transaction: vi.fn(async (callback: (cliente: typeof tx) => Promise<unknown>) => callback(tx)),
    };
});
vi.mock("@/lib/prisma", () => ({ prisma: {
    user: { findUnique: mocks.read, findMany: mocks.candidates, create: mocks.create },
    estudiante: { findUnique: mocks.matricula }, empresa: { findUnique: mocks.rfc },
    $transaction: mocks.transaction,
} }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session, createSession: vi.fn() }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.email }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare, genSalt: vi.fn(), hash: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ delete: mocks.cookieDelete })) }));
vi.mock("resend", () => ({ Resend: class { emails = { send: vi.fn() }; } }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: vi.fn(), esRutaInternaPermitida: vi.fn() }));
vi.mock("./_shared", () => ({ sincronizarHitoPerfilEstudiante: vi.fn() }));

import { suspenderCuentaEstudiante } from "./cuenta";
import { borrarCuentasProgramadas } from "@/lib/tareaDiaria/cuentasProgramadas";
import { cancelarRegistroPendienteAction } from "@/actions/auth";
import { registrarEstudiante } from "@/actions/registro";
import { registrarEmpresa } from "@/actions/registroEmpresa";
import { eliminarCuentaNoVerificada } from "@/lib/postulaciones/cascadasCuenta";

const ahora = new Date("2026-10-04T12:00:00Z");
function cuenta() {
    return {
        id: 7, correo: "ana@utchetumal.edu.mx", password_hash: "hash", rol: "ESTUDIANTE",
        activo: true, deletedAt: null, scheduledDeletionAt: null, verifiedAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"), otpExpiresAt: new Date("2026-10-01"),
        estudiante: { id: 42, updatedAt: new Date("2026-01-01") }, empresa: null,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
    mocks.session.mockResolvedValue({ userId: 7 });
    mocks.compare.mockResolvedValue(true);
    mocks.read.mockResolvedValue(cuenta());
    mocks.tx.user.findUnique.mockResolvedValue(cuenta());
    mocks.tx.user.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.user.deleteMany.mockResolvedValue({ count: 1 });
    mocks.tx.asignacionPlaza.findMany.mockResolvedValue([]);
    mocks.tx.asignacionPlaza.count.mockResolvedValue(0);
    mocks.tx.vacante.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.trabajoCierre.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.$queryRaw.mockImplementation(async (sql: TemplateStringsArray | Prisma.Sql) => {
        const text = "text" in sql ? sql.text : sql.join("");
        return text.includes('SELECT p.id FROM "Postulacion" p') && !text.includes('SELECT a.id') ? [{ id: 30 }, { id: 31 }] : [];
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("suspension atomica de cuenta", () => {
    it("bloquea en orden, omite solo outbox propio pendiente/error y mantiene borrado y 15 dias", async () => {
        mocks.transaction.mockImplementationOnce(async (callback) => {
            const result = await callback(mocks.tx);
            expect(mocks.email).not.toHaveBeenCalled();
            return result;
        });
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        const locks = mocks.tx.$queryRaw.mock.calls.map(([sql]) => sql.join(""));
        expect(locks).toHaveLength(5);
        ["User", "Empresa", "Vacante", "Postulacion", "AsignacionPlaza"].forEach((table, index) => {
            expect(locks[index]).toContain(`FROM "${table}"`);
            expect(locks[index]).toContain("FOR UPDATE");
            if (index > 0) expect(locks[index]).toContain("ORDER BY");
        });
        expect(mocks.tx.outboxEvento.updateMany).toHaveBeenCalledWith({
            where: { postulacionId: { in: [30, 31] }, estado: { in: ["PENDIENTE", "ERROR"] } }, data: { estado: "OMITIDO" },
        });
        expect(mocks.tx.postulacion.deleteMany).toHaveBeenCalledWith({ where: { estudianteId: 42 } });
        expect(mocks.tx.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ id: 7, password_hash: "hash", updatedAt: cuenta().updatedAt }),
            data: { deletedAt: ahora, scheduledDeletionAt: new Date("2026-10-19T12:00:00Z") },
        }));
        expect(mocks.tx.outboxEvento.updateMany.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.postulacion.deleteMany.mock.invocationCallOrder[0]);
        expect(mocks.tx.user.updateMany.mock.invocationCallOrder[0]).toBeLessThan(mocks.email.mock.invocationCallOrder[0]);
        expect(mocks.email).toHaveBeenCalledOnce();
    });

    it.each([
        { password_hash: "otro" }, { rol: "EMPRESA" }, { activo: false }, { deletedAt: ahora },
        { verifiedAt: null }, { estudiante: null }, { updatedAt: ahora },
        { estudiante: { id: 42, updatedAt: ahora } },
    ])("rechaza la cuenta fresca incompatible %j antes de efectos", async (cambio) => {
        mocks.tx.user.findUnique.mockResolvedValue({ ...cuenta(), ...cambio });
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toHaveProperty("error");
        expect(mocks.tx.$queryRaw).toHaveBeenCalledOnce();
        expect(mocks.tx.postulacion.deleteMany).not.toHaveBeenCalled();
        expect(mocks.email).not.toHaveBeenCalled();
    });

    it("aborta cuando falla el update condicional y no envia correo", async () => {
        mocks.tx.user.updateMany.mockResolvedValue({ count: 0 });
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toHaveProperty("error");
        expect(mocks.email).not.toHaveBeenCalled();
    });

    it("un reintento de transaccion no duplica el envio de correo", async () => {
        mocks.transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("deadlock", { code: "P2034", clientVersion: "6" }));
        const result = suspenderCuentaEstudiante({ passwordActual: "password" });
        await vi.runAllTimersAsync();
        expect(await result).toEqual({ success: true });
        expect(mocks.transaction).toHaveBeenCalledTimes(2);
        expect(mocks.email).toHaveBeenCalledOnce();
    });
});

describe("suspension de cuenta con plazas asignadas", () => {
    const vacanteUpdatedAt = new Date("2026-09-30T00:00:00Z");
    function asignacion(estatus: "CONFIRMADA" | "RESERVADA", vacante: Record<string, unknown> = {}) {
        return {
            id: 90, version: 3, estatus, expiraAt: new Date("2026-10-10T00:00:00Z"),
            postulacion: { estudiante: { nombre: "Ana", apellidoPaterno: "Perez" } },
            vacante: {
                id: 5, titulo: "Dev Jr", estatus: "CERRADA", causaConclusion: "CUPO_CUBIERTO", numPosiciones: 1,
                fecha_limite: new Date("2026-12-01T12:00:00Z"), updatedAt: vacanteUpdatedAt,
                empresa: { nombre_comercial: "Acme", estatus_verificacion: "APROBADA", usuario: { id: 70, correo: "rh@acme.mx" } },
                ...vacante,
            },
        };
    }

    it("reabre como ABIERTA la vacante cerrada por cupo, cancela el cierre y avisa a la empresa antes de borrar", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("CONFIRMADA")]);
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        expect(mocks.tx.asignacionPlaza.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { postulacion: { estudianteId: 42 }, OR: [{ estatus: "CONFIRMADA" }, { estatus: "RESERVADA", expiraAt: { gt: ahora } }] },
        }));
        expect(mocks.tx.vacante.updateMany).toHaveBeenCalledWith({
            where: { id: 5, updatedAt: vacanteUpdatedAt, estatus: "CERRADA", causaConclusion: "CUPO_CUBIERTO" },
            data: { estatus: "ABIERTA", procesoConcluidoAt: null, causaConclusion: null, cerrada_en: null },
        });
        expect(mocks.tx.trabajoCierre.updateMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { vacanteId: 5, estado: { in: ["PENDIENTE", "EN_PROCESO"] } },
            data: expect.objectContaining({ estado: "CANCELADO" }),
        }));
        expect(mocks.tx.notificacion.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            usuarioId: 70, titulo: "Plaza liberada: vacante reabierta",
            mensaje: expect.stringContaining("Ana Perez suspendió su cuenta"),
        }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            postulacionId: null, destinatarioEmail: "rh@acme.mx", claveDeduplicacion: "plaza-liberada-suspension:90:3",
        }) });
        expect(mocks.tx.outboxEvento.create.mock.invocationCallOrder[0])
            .toBeLessThan(mocks.tx.postulacion.deleteMany.mock.invocationCallOrder[0]);
    });

    it("reabre como VENCIDA si la fecha limite ya paso, para que la empresa decida extenderla", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("CONFIRMADA", { fecha_limite: new Date("2026-09-01T12:00:00Z") })]);
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        expect(mocks.tx.vacante.updateMany).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ estatus: "VENCIDA" }),
        }));
        expect(mocks.tx.notificacion.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            mensaje: expect.stringContaining("extiéndela"),
        }) });
    });

    it("reabre en PAUSADA si la empresa no esta aprobada", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("CONFIRMADA", {
            empresa: { nombre_comercial: "Acme", estatus_verificacion: "SUSPENDIDA", usuario: { id: 70, correo: "rh@acme.mx" } },
        })]);
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        expect(mocks.tx.vacante.updateMany).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ estatus: "PAUSADA" }),
        }));
    });

    it("una reserva en vacante abierta solo avisa; no reabre ni toca el cierre", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("RESERVADA", { estatus: "ABIERTA", causaConclusion: null })]);
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        expect(mocks.tx.vacante.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.trabajoCierre.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.notificacion.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            titulo: "Plaza liberada por suspensión de cuenta", mensaje: expect.stringContaining("su reserva de plaza"),
        }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledOnce();
    });

    it("no reabre si otras plazas confirmadas siguen cubriendo el cupo", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("CONFIRMADA")]);
        mocks.tx.asignacionPlaza.count.mockResolvedValue(1);
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({ success: true });
        expect(mocks.tx.vacante.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.notificacion.create).toHaveBeenCalledOnce();
    });

    it("si la vacante cambio durante la suspension aborta todo sin borrar ni enviar correo", async () => {
        mocks.tx.asignacionPlaza.findMany.mockResolvedValue([asignacion("CONFIRMADA")]);
        mocks.tx.vacante.updateMany.mockResolvedValue({ count: 0 });
        expect(await suspenderCuentaEstudiante({ passwordActual: "password" })).toEqual({
            error: "Una vacante cambió durante la suspensión. Vuelve a intentarlo.",
        });
        expect(mocks.tx.postulacion.deleteMany).not.toHaveBeenCalled();
        expect(mocks.email).not.toHaveBeenCalled();
    });
});

describe("RN-NOT-09 tarea diaria: cuentas dadas de baja con candidatos obsoletos", () => {
    // ahora = 2026-10-04 07:00 en Chetumal: se borran las bajas programadas hasta el fin de ese día.
    const corte = new Date("2026-10-05T05:00:00.000Z");
    const correr = () => borrarCuentasProgramadas({ hoy: "2026-10-04", presupuesto: { agotado: () => false } });
    const vencida = () => ({ ...cuenta(), scheduledDeletionAt: new Date("2026-10-01") });

    it("busca por lotes las bajas programadas para hoy o antes en fechas de Chetumal", async () => {
        mocks.candidates.mockResolvedValue([]);
        expect(await correr()).toEqual({ procesados: 0, fallidos: 0, omitidos: 0, incompleto: false });
        expect(mocks.candidates).toHaveBeenCalledWith({
            where: { id: { gt: 0 }, scheduledDeletionAt: { lt: corte } },
            select: { id: true, scheduledDeletionAt: true, updatedAt: true },
            orderBy: { id: "asc" }, take: 100,
        });
    });
    it("no elimina una cuenta reactivada y cuenta solo las realmente borradas", async () => {
        mocks.candidates.mockResolvedValue([vencida(), { ...vencida(), id: 8 }]);
        mocks.tx.user.findUnique.mockResolvedValueOnce(cuenta()).mockResolvedValueOnce({ ...vencida(), id: 8 });
        expect(await correr()).toEqual({ procesados: 1, fallidos: 0, omitidos: 1, incompleto: false });
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledOnce();
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: {
            id: 8, updatedAt: vencida().updatedAt, scheduledDeletionAt: { equals: vencida().scheduledDeletionAt, lt: corte },
        } });
    });
    it("no elimina una fecha reprogramada ni una version de cuenta distinta", async () => {
        mocks.candidates.mockResolvedValue([vencida(), { ...vencida(), id: 8 }]);
        mocks.tx.user.findUnique.mockResolvedValueOnce({ ...vencida(), scheduledDeletionAt: new Date("2026-10-02") })
            .mockResolvedValueOnce({ ...vencida(), id: 8, updatedAt: ahora });
        expect(await correr()).toMatchObject({ procesados: 0, omitidos: 2 });
        expect(mocks.tx.outboxEvento.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
    });
    it("no elimina una baja programada para mañana en Chetumal", async () => {
        const manana = { ...vencida(), scheduledDeletionAt: corte };
        mocks.candidates.mockResolvedValue([manana]);
        mocks.tx.user.findUnique.mockResolvedValue(manana);
        expect(await correr()).toMatchObject({ procesados: 0, omitidos: 1 });
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
    });
    it("una cuenta que falla se anota y no detiene a las demás", async () => {
        mocks.candidates.mockResolvedValue([vencida(), { ...vencida(), id: 8 }]);
        mocks.tx.user.findUnique.mockResolvedValueOnce(vencida()).mockResolvedValueOnce({ ...vencida(), id: 8 });
        mocks.tx.user.deleteMany.mockResolvedValueOnce({ count: 0 });
        expect(await correr()).toEqual({ procesados: 1, fallidos: 1, omitidos: 0, incompleto: false });
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledTimes(2);
        expect(console.error).toHaveBeenCalledWith("[tarea-diaria] cuentasProgramadas: falló el elemento 7", expect.any(Error));
    });
});

describe("borrado de registros pendientes", () => {
    it("cancelacion no borra un usuario verificado despues de la lectura ni limpia cookie", async () => {
        mocks.read.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        expect(await cancelarRegistroPendienteAction(cuenta().correo)).toHaveProperty("error");
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
        expect(mocks.cookieDelete).not.toHaveBeenCalled();
    });
    it("cancelacion bloquea cascadas y borra solo el ID no verificado", async () => {
        mocks.read.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        mocks.tx.user.findUnique.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        expect(await cancelarRegistroPendienteAction(cuenta().correo)).toMatchObject({ success: true });
        expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(5);
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: 7, verifiedAt: null } });
        expect(mocks.cookieDelete).toHaveBeenCalledWith("registro_pendiente");
    });
    it("conserva la expiracion OTP esperada y rechaza una renovacion concurrente", async () => {
        mocks.tx.user.findUnique.mockResolvedValue({ ...cuenta(), verifiedAt: null, otpExpiresAt: ahora });
        expect(await eliminarCuentaNoVerificada(7, cuenta().otpExpiresAt)).toBe(false);
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
        mocks.tx.user.findUnique.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        expect(await eliminarCuentaNoVerificada(7, cuenta().otpExpiresAt)).toBe(true);
        expect(mocks.tx.user.deleteMany).toHaveBeenCalledWith({ where: {
            id: 7, verifiedAt: null, otpExpiresAt: { equals: cuenta().otpExpiresAt, lt: ahora },
        } });
    });
    it("cancelacion con count cero devuelve conflicto sin limpiar cookie", async () => {
        mocks.read.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        mocks.tx.user.findUnique.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        mocks.tx.user.deleteMany.mockResolvedValue({ count: 0 });
        expect(await cancelarRegistroPendienteAction(cuenta().correo)).toEqual({ error: "El registro cambió. Vuelve a intentarlo." });
        expect(mocks.cookieDelete).not.toHaveBeenCalled();
    });
    it.each(["estudiante", "empresa"])("registro %s no recrea tras verificacion concurrente del correo anterior", async (tipo) => {
        mocks.read.mockResolvedValue({ ...cuenta(), verifiedAt: null });
        const datos = {
            correo: "nuevo@utchetumal.edu.mx", correoAnterior: cuenta().correo, aceptaTerminos: true,
            password: "password", nombre_comercial: "Empresa", rfc: "RFC", nombre: "Ana", apellidoPaterno: "Perez", cargo_contacto: "RH",
            matricula: "1234567890", estatus_academico: EstatusAcademico.ACTIVO, carreraId: "1",
        };
        const result = tipo === "estudiante" ? await registrarEstudiante(datos) : await registrarEmpresa(datos);
        expect(result).toMatchObject({ success: false, error: expect.stringContaining("verificado") });
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
    });
    it.each(["estudiante", "empresa"])("registro %s conserva la cuenta de matricula/RFC verificada concurrentemente", async (tipo) => {
        mocks.read.mockResolvedValue(null);
        const pendiente = { ...cuenta(), verifiedAt: null };
        mocks.matricula.mockResolvedValue({ usuario: pendiente });
        mocks.rfc.mockResolvedValue({ usuario: pendiente });
        const datos = {
            correo: "nuevo@utchetumal.edu.mx", aceptaTerminos: true, matricula: "1234567890",
            password: "password", nombre_comercial: "Empresa", rfc: "RFC", nombre: "Ana", apellidoPaterno: "Perez", cargo_contacto: "RH",
            estatus_academico: EstatusAcademico.ACTIVO, carreraId: "1",
        };
        const result = tipo === "estudiante" ? await registrarEstudiante(datos) : await registrarEmpresa(datos);
        expect(result).toMatchObject({ success: false, error: expect.stringContaining("verificado") });
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.tx.user.deleteMany).not.toHaveBeenCalled();
    });
});
