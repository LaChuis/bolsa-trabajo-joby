import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
    const tx = {
        asignacionPlaza: { findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn(), count: vi.fn() },
        postulacion: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
        postulacionEvento: { create: vi.fn() }, outboxEvento: { create: vi.fn() }, notificacion: { create: vi.fn() },
        vacante: { updateMany: vi.fn() }, trabajoCierre: { create: vi.fn() }, $executeRaw: vi.fn(),
    };
    return {
        tx, auth: vi.fn(), cuenta: vi.fn(), bloqueo: vi.fn(), ocupacion: vi.fn(),
        transaction: vi.fn(async (callback: (cliente: typeof tx) => Promise<unknown>) => callback(tx)),
    };
});
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("./transaccion", () => ({
    ErrorProcesoSeleccion: class extends Error {}, ejecutarTransaccionSeleccion: mocks.transaction,
    bloquearCuentaActor: mocks.cuenta, bloquearAsignacion: mocks.bloqueo, contarOcupacionVigente: mocks.ocupacion,
}));
import { confirmarOfertaPlazaService, declinarOfertaPlazaService } from "./responderOfertaPlaza";
import * as expiracion from "./expirarReservas";

const ahora = new Date("2026-10-04T12:00:00Z");
const vacante = { id: 10, empresaId: 20, numPosiciones: 2, procesoConcluidoAt: null, causaConclusion: null, empresa: { estatus_verificacion: "SUSPENDIDA" } };
const post = {
    id: 30, version: 4, estatus: "ACEPTADA", estudianteId: 40, vacanteId: 10,
    estudiante: { nombre: "Ana", apellidoPaterno: "Perez" },
    vacante: { id: 10, empresaId: 20, titulo: "Practicas", empresa: { nombre_comercial: "Empresa", usuario: { id: 70, correo: "empresa@example.test" } } },
};
const asignacion = { id: 80, version: 2, estatus: "RESERVADA", postulacionId: 30, vacanteId: 10, expiraAt: new Date(ahora.getTime() + 1), postulacion: post };

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
    mocks.auth.mockResolvedValue({ id: 1, estudiante: { id: 999 } });
    mocks.cuenta.mockResolvedValue({ id: 1, estudiante: { id: 40 } });
    mocks.bloqueo.mockResolvedValue(vacante);
    mocks.tx.asignacionPlaza.findUnique.mockResolvedValue(asignacion);
    mocks.tx.asignacionPlaza.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.asignacionPlaza.findUniqueOrThrow.mockResolvedValue({ ...asignacion, version: 3 });
    mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.postulacion.findUniqueOrThrow.mockResolvedValue({ ...post, version: 5 });
    mocks.ocupacion.mockResolvedValue(2);
    mocks.tx.asignacionPlaza.count.mockResolvedValue(1);
    mocks.tx.vacante.updateMany.mockResolvedValue({ count: 1 });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe.each([
    { nombre: "confirmar", servicio: confirmarOfertaPlazaService, estado: "CONFIRMADA", prefijo: "plaza-confirmada" },
    { nombre: "declinar", servicio: declinarOfertaPlazaService, estado: "DECLINADA", prefijo: "plaza-declinada" },
])("$nombre Phase2", ({ servicio, estado, prefijo }) => {
    it("valida estudiante fresco y version, incrementa ambas versiones y audita la version actualizada", async () => {
        expect(await servicio({ asignacionId: 80, versionEsperada: 2 })).toMatchObject({ success: true });
        expect(mocks.cuenta.mock.invocationCallOrder[0]).toBeLessThan(mocks.bloqueo.mock.invocationCallOrder[0]);
        expect(mocks.bloqueo.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.asignacionPlaza.findUnique.mock.invocationCallOrder[0]);
        expect(mocks.tx.asignacionPlaza.updateMany).toHaveBeenCalledWith({
            where: { id: 80, version: 2, estatus: "RESERVADA", vacanteId: 10, postulacionId: 30, expiraAt: { gt: ahora } },
            data: { estatus: estado, version: { increment: 1 }, respondidaAt: ahora },
        });
        expect(mocks.tx.postulacion.updateMany).toHaveBeenCalledWith({ where: { id: 30, version: 4, estatus: "ACEPTADA", estudianteId: 40, vacanteId: 10 }, data: { version: { increment: 1 } } });
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ secuencia: 5, estatusNuevo: "ACEPTADA" }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ claveDeduplicacion: `${prefijo}:80:3` }) });
        expect(mocks.tx.notificacion.create).toHaveBeenCalledOnce();
    });

    it.each([0, -1])("al vencer (%s ms) solo marca VENCIDA, conserva ACEPTADA y confirma auditoria/outbox", async (delta) => {
        const helper = vi.spyOn(expiracion, "expirarReservaEnTransaccion");
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ ...asignacion, expiraAt: new Date(ahora.getTime() + delta) });
        expect(await servicio({ asignacionId: 80, versionEsperada: 2 })).toMatchObject({ success: false, error: expect.stringContaining("expirado") });
        expect(helper).toHaveBeenCalledWith(mocks.tx, expect.objectContaining({ actor: { rol: "ESTUDIANTE", id: 1 } }));
        expect(mocks.tx.asignacionPlaza.updateMany).toHaveBeenCalledWith({
            where: expect.objectContaining({ version: 2, estatus: "RESERVADA", expiraAt: { equals: new Date(ahora.getTime() + delta), lte: ahora } }),
            data: { estatus: "VENCIDA", version: { increment: 1 } },
        });
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ secuencia: 5, tipo: "PLAZA_VENCIDA", estatusNuevo: "ACEPTADA", actorRol: "ESTUDIANTE", actorId: 1 }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ claveDeduplicacion: "plaza-vencida:80:3" }) });
        expect(mocks.ocupacion).not.toHaveBeenCalled();
        expect(mocks.tx.trabajoCierre.create).not.toHaveBeenCalled();
        await expect(mocks.transaction.mock.results[0].value).resolves.toMatchObject({ success: false });
    });

    it("rechaza version obsoleta incluso al expirar", async () => {
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ ...asignacion, expiraAt: ahora });
        expect(await servicio({ asignacionId: 80, versionEsperada: 1 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.updateMany).not.toHaveBeenCalled();
    });

    it.each(["CONFIRMADA", "DECLINADA", "VENCIDA"])("rechaza asignacion %s", async (estatus) => {
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ ...asignacion, estatus });
        expect(await servicio({ asignacionId: 80 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.updateMany).not.toHaveBeenCalled();
    });

    it("rechaza estudiante distinto y candidatura no aceptada", async () => {
        mocks.cuenta.mockResolvedValue({ id: 1, estudiante: { id: 41 } });
        expect(await servicio({ asignacionId: 80 })).toMatchObject({ success: false });
        mocks.cuenta.mockResolvedValue({ id: 1, estudiante: { id: 40 } });
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ ...asignacion, postulacion: { ...post, estatus: "RECHAZADA" } });
        expect(await servicio({ asignacionId: 80 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.updateMany).not.toHaveBeenCalled();
    });

    it.each(["asignacion", "postulacion"])("aborta ante CAS fallido de %s sin eventos ni replay", async (recurso) => {
        if (recurso === "asignacion") mocks.tx.asignacionPlaza.updateMany.mockResolvedValue({ count: 0 });
        else mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 0 });
        expect(await servicio({ asignacionId: 80 })).toMatchObject({ success: false });
        await expect(mocks.transaction.mock.results[0].value).rejects.toThrow("cambiado");
        expect(mocks.tx.postulacionEvento.create).not.toHaveBeenCalled();
        expect(mocks.transaction).toHaveBeenCalledOnce();
    });
});

describe("confirmacion y cierre", () => {
    it.each(["CANCELADA_EMPRESA", "VENCIDA", "CUPO_CUBIERTO"])("confirma tras conclusion %s y suspension sin sobrescribir marcadores", async (causaConclusion) => {
        mocks.bloqueo.mockResolvedValue({ ...vacante, estatus: "CERRADA", procesoConcluidoAt: ahora, causaConclusion, cerrada_en: ahora });
        mocks.tx.asignacionPlaza.count.mockResolvedValue(2);
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.vacante.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.trabajoCierre.create).not.toHaveBeenCalled();
    });

    it("preserva causa existente incluso sin fecha de conclusion", async () => {
        mocks.bloqueo.mockResolvedValue({ ...vacante, causaConclusion: "CANCELADA_EMPRESA" });
        mocks.tx.asignacionPlaza.count.mockResolvedValue(2);
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.vacante.updateMany).not.toHaveBeenCalled();
    });
    it("rechaza sobreocupacion sin excluir la reserva actual", async () => {
        mocks.ocupacion.mockResolvedValue(3);
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: false });
        expect(mocks.ocupacion).toHaveBeenCalledWith(mocks.tx, 10, ahora);
        expect(mocks.tx.asignacionPlaza.updateMany).not.toHaveBeenCalled();
    });

    it("cierra solo al completar confirmadas, con condicion y trabajo atomico", async () => {
        mocks.tx.asignacionPlaza.count.mockResolvedValue(2);
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.vacante.updateMany).toHaveBeenCalledWith({ where: { id: 10, procesoConcluidoAt: null, causaConclusion: null }, data: expect.objectContaining({ estatus: "CERRADA", causaConclusion: "CUPO_CUBIERTO" }) });
        expect(mocks.tx.trabajoCierre.create).toHaveBeenCalledOnce();
    });

    it("no cierra por reservas ni duplica un cierre concluido", async () => {
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.vacante.updateMany).not.toHaveBeenCalled();
        mocks.bloqueo.mockResolvedValue({ ...vacante, procesoConcluidoAt: ahora });
        mocks.tx.asignacionPlaza.count.mockResolvedValue(2);
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.trabajoCierre.create).not.toHaveBeenCalled();
    });

    it("no crea trabajo si el cierre condicional no modifica la vacante", async () => {
        mocks.tx.asignacionPlaza.count.mockResolvedValue(2);
        mocks.tx.vacante.updateMany.mockResolvedValue({ count: 0 });
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: true });
        expect(mocks.tx.trabajoCierre.create).not.toHaveBeenCalled();
    });

    it("usa reloj posterior al bloqueo para vencer una reserva", async () => {
        mocks.bloqueo.mockImplementation(async () => { vi.setSystemTime(asignacion.expiraAt); return vacante; });
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toMatchObject({ success: false, error: expect.stringContaining("expirado") });
        expect(mocks.tx.asignacionPlaza.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { estatus: "VENCIDA", version: { increment: 1 } } }));
    });

    it("registra errores internos sin exponerlos", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.bloqueo.mockRejectedValue(new Error("secret database detail"));
        expect(await confirmarOfertaPlazaService({ asignacionId: 80 })).toEqual({ success: false, error: "Error al procesar la respuesta a la oferta de plaza." });
        expect(log).toHaveBeenCalled();
        log.mockRestore();
    });
});
