import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
    const tx = {
        $queryRaw: vi.fn(), $executeRaw: vi.fn(),
        postulacion: { findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
        asignacionPlaza: { findUnique: vi.fn(), create: vi.fn() },
        postulacionEvento: { create: vi.fn() }, notificacion: { create: vi.fn() }, outboxEvento: { create: vi.fn() },
        perfilComunidad: { create: vi.fn() }, conversacion: { findFirst: vi.fn() },
        solicitudContacto: { findFirst: vi.fn(), create: vi.fn() },
    };
    return {
        tx, auth: vi.fn(), cuenta: vi.fn(), bloqueo: vi.fn(), ocupacion: vi.fn(),
        transaction: vi.fn(async (callback: (cliente: typeof tx) => Promise<unknown>) => callback(tx)),
    };
});
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.auth }));
vi.mock("./transaccion", () => ({
    ErrorProcesoSeleccion: class extends Error {},
    ejecutarTransaccionSeleccion: mocks.transaction, bloquearCuentaActor: mocks.cuenta,
    bloquearPostulacion: mocks.bloqueo, contarOcupacionVigente: mocks.ocupacion,
}));
import { seleccionarCandidatoService } from "./seleccionarCandidato";

const ahora = new Date("2026-10-04T12:00:00Z");
const vacante = { id: 10, empresaId: 20, numPosiciones: 2, procesoConcluidoAt: null, empresa: { estatus_verificacion: "APROBADA" } };
const post = {
    id: 30, version: 4, estatus: "ENVIADA", editableHasta: ahora, primeraVistaAt: null,
    vacanteId: 10, estudianteId: 40,
    estudiante: { id: 40, usuarioId: 50, nombre: "Ana", apellidoPaterno: "Perez", usuario: { correo: "ana@example.test" }, perfilComunidad: { id: 60 } },
    vacante: { id: 10, empresaId: 20, titulo: "Practicas", empresa: { id: 20, nombre_comercial: "Empresa", perfilComunidad: { id: 70 } } },
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
    mocks.auth.mockResolvedValue({ id: 1, empresa: { id: 999, estatus_verificacion: "APROBADA" } });
    mocks.cuenta.mockResolvedValue({ id: 1, empresa: { id: 20 } });
    mocks.bloqueo.mockResolvedValue(vacante);
    mocks.tx.postulacion.findUnique.mockResolvedValue(post);
    mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.postulacion.findUniqueOrThrow.mockResolvedValue({ ...post, version: 5, estatus: "ACEPTADA" });
    mocks.tx.asignacionPlaza.findUnique.mockResolvedValue(null);
    mocks.ocupacion.mockResolvedValue(1);
});
afterEach(() => vi.useRealTimers());

describe("seleccionarCandidatoService Phase2", () => {
    it("usa la empresa fresca y conserva reserva, auditoria, outbox e invitacion atomicas", async () => {
        expect(await seleccionarCandidatoService({ postulacionId: 30, versionEsperada: 4 })).toMatchObject({ success: true, plazasOcupadas: 2 });
        expect(mocks.cuenta).toHaveBeenCalledWith(mocks.tx, { usuarioId: 1, rol: "EMPRESA" });
        expect(mocks.cuenta.mock.invocationCallOrder[0]).toBeLessThan(mocks.bloqueo.mock.invocationCallOrder[0]);
        expect(mocks.bloqueo.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.$queryRaw.mock.invocationCallOrder[0]);
        expect(mocks.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.postulacion.findUnique.mock.invocationCallOrder[0]);
        expect(mocks.ocupacion).toHaveBeenCalledWith(mocks.tx, 10, ahora);
        expect(mocks.tx.asignacionPlaza.create).toHaveBeenCalledWith({ data: expect.objectContaining({ expiraAt: new Date("2026-10-07T12:00:00Z"), estatus: "RESERVADA" }) });
        expect(mocks.tx.postulacion.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 30, version: 4, estatus: "ENVIADA", editableHasta: { lte: ahora }, vacante: { empresaId: 20, procesoConcluidoAt: null } }) }));
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ secuencia: 5 }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ claveDeduplicacion: "oferta-plaza:30:5" }) });
        expect(mocks.tx.notificacion.create).toHaveBeenCalledOnce();
        expect(mocks.tx.solicitudContacto.create).toHaveBeenCalledOnce();
    });

    it.each(["SUSPENDIDA", "PENDIENTE", "RECHAZADA"])("rechaza empresa fresca %s sin confiar en la captura", async (estado) => {
        mocks.bloqueo.mockResolvedValue({ ...vacante, empresa: { estatus_verificacion: estado } });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.create).not.toHaveBeenCalled();
    });

    it.each([0, -1, 1.5, NaN, Infinity])("rechaza vigencia invalida %s antes de escribir", async (dias) => {
        expect(await seleccionarCandidatoService({ postulacionId: 30, diasVigenciaReserva: dias })).toMatchObject({ success: false });
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it.each(["RESERVADA", "CONFIRMADA", "DECLINADA", "VENCIDA"])("no sobrescribe asignacion existente %s", async (estatus) => {
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ estatus });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.create).not.toHaveBeenCalled();
    });

    it("no excluye plazas ocupadas al validar capacidad", async () => {
        mocks.ocupacion.mockResolvedValue(2);
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.create).not.toHaveBeenCalled();
    });

    it("rechaza version obsoleta sin reintentar la version", async () => {
        expect(await seleccionarCandidatoService({ postulacionId: 30, versionEsperada: 3 })).toMatchObject({ success: false });
        expect(mocks.tx.postulacion.updateMany).not.toHaveBeenCalled();
    });

    it("un CAS fallido aborta el callback y no emite eventos", async () => {
        mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 0 });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false, error: expect.stringContaining("modificada") });
        await expect(mocks.transaction.mock.results[0].value).rejects.toThrow("modificada");
        expect(mocks.tx.postulacionEvento.create).not.toHaveBeenCalled();
        expect(mocks.transaction).toHaveBeenCalledOnce();
    });

    it.each(["PAUSADA", "VENCIDA", "CERRADA"])("no agrega gate de vacante %s sin conclusion formal", async (estatus) => {
        mocks.bloqueo.mockResolvedValue({ ...vacante, estatus });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: true });
    });

    it("valida gracia, propiedad y conclusion despues del bloqueo", async () => {
        mocks.tx.postulacion.findUnique.mockResolvedValue({ ...post, editableHasta: new Date(ahora.getTime() + 1) });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        mocks.tx.postulacion.findUnique.mockResolvedValue(post);
        mocks.bloqueo.mockResolvedValue({ ...vacante, empresaId: 21 });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        mocks.bloqueo.mockResolvedValue({ ...vacante, procesoConcluidoAt: ahora });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: false });
        expect(mocks.tx.asignacionPlaza.create).not.toHaveBeenCalled();
    });

    it("calcula el plazo con reloj posterior a los bloqueos", async () => {
        const despues = new Date(ahora.getTime() + 60000);
        mocks.tx.$queryRaw.mockImplementation(async () => { vi.setSystemTime(despues); });
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toMatchObject({ success: true });
        expect(mocks.ocupacion).toHaveBeenCalledWith(mocks.tx, 10, despues);
    });

    it("no expone errores internos", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.bloqueo.mockRejectedValue(new Error("secret database detail"));
        expect(await seleccionarCandidatoService({ postulacionId: 30 })).toEqual({ success: false, error: "Error interno al procesar la selección del candidato." });
        expect(log).toHaveBeenCalled();
        log.mockRestore();
    });
});
