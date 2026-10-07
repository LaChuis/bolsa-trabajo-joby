import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
    const tx = {
        asignacionPlaza: { findUnique: vi.fn(), updateMany: vi.fn() },
        postulacion: { updateMany: vi.fn() }, postulacionEvento: { create: vi.fn() },
        notificacion: { create: vi.fn() }, outboxEvento: { create: vi.fn() }, $executeRaw: vi.fn(),
    };
    return { tx, rutas: vi.fn(), bloqueo: vi.fn(), transaction: vi.fn(async (callback: (cliente: typeof tx) => Promise<unknown>) => callback(tx)) };
});
vi.mock("@/lib/prisma", () => ({ prisma: { asignacionPlaza: { findMany: mocks.rutas } } }));
vi.mock("./transaccion", () => ({
    ErrorProcesoSeleccion: class extends Error {}, bloquearAsignacion: mocks.bloqueo, ejecutarTransaccionSeleccion: mocks.transaction,
}));
import { expirarReservasVencidas } from "./expirarReservas";

const ahora = new Date("2026-10-04T12:00:00Z");
const vacante = { id: 10, empresaId: 20, procesoConcluidoAt: ahora, causaConclusion: "CANCELADA_EMPRESA" };
const post = {
    id: 30, version: 4, estatus: "ACEPTADA", estudianteId: 40, vacanteId: 10,
    estudiante: { nombre: "Ana", apellidoPaterno: "Perez" },
    vacante: { id: 10, empresaId: 20, titulo: "Practicas", empresa: { estatus_verificacion: "SUSPENDIDA", nombre_comercial: "Empresa", usuario: { id: 70, correo: "empresa@example.test" } } },
};
const reserva = { id: 80, version: 2, estatus: "RESERVADA", postulacionId: 30, vacanteId: 10, expiraAt: ahora, postulacion: post };

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaction.mockImplementation(async (callback) => callback(mocks.tx));
    mocks.rutas.mockResolvedValue([{ id: 80 }]);
    mocks.bloqueo.mockResolvedValue(vacante);
    mocks.tx.asignacionPlaza.findUnique.mockResolvedValue(reserva);
    mocks.tx.asignacionPlaza.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 1 });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("expirarReservasVencidas", () => {
    it("usa reloj posterior al bloqueo y version fresca, no los datos de enrutamiento", async () => {
        mocks.bloqueo.mockImplementation(async () => { vi.setSystemTime(new Date(ahora.getTime() + 100)); return vacante; });
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue({ ...reserva, version: 8, expiraAt: new Date(ahora.getTime() + 50), postulacion: { ...post, version: 10 } });
        expect(await expirarReservasVencidas()).toEqual({ expiradas: 1, omitidas: 0, errores: 0 });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ claveDeduplicacion: "plaza-vencida:80:9" }) });
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ secuencia: 11 }) });
    });
    it.each([[undefined, 25], [0, 1], [-2, 1], [200, 100], [2.9, 2], [NaN, 25]])("limita lote %s a %s y ordena rutas vencidas", async (limite, take) => {
        expect(await expirarReservasVencidas(limite)).toEqual({ expiradas: 1, omitidas: 0, errores: 0 });
        expect(mocks.rutas).toHaveBeenCalledWith({ where: { estatus: "RESERVADA", expiraAt: { lte: ahora } }, select: { id: true }, take, orderBy: [{ expiraAt: "asc" }, { id: "asc" }] });
    });

    it("vence al limite tras cierre/suspension, audita sistema sin impersonacion y conserva fechas/ACEPTADA", async () => {
        await expirarReservasVencidas();
        expect(mocks.bloqueo.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.asignacionPlaza.findUnique.mock.invocationCallOrder[0]);
        expect(mocks.tx.asignacionPlaza.updateMany).toHaveBeenCalledWith({
            where: { id: 80, version: 2, estatus: "RESERVADA", vacanteId: 10, postulacionId: 30, expiraAt: { equals: ahora, lte: ahora } },
            data: { estatus: "VENCIDA", version: { increment: 1 } },
        });
        expect(mocks.tx.postulacion.updateMany).toHaveBeenCalledWith({ where: { id: 30, version: 4, estatus: "ACEPTADA", estudianteId: 40, vacanteId: 10 }, data: { version: { increment: 1 } } });
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ tipo: "PLAZA_VENCIDA", secuencia: 5, actorRol: "ADMIN", actorId: null, estatusNuevo: "ACEPTADA", mensajePublico: expect.stringContaining("automaticamente") }) });
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({ claveDeduplicacion: "plaza-vencida:80:3", mensaje: expect.not.stringMatching(/reabr|otro aspirante/i) }) });
        expect(mocks.tx.notificacion.create).toHaveBeenCalledOnce();
        expect(mocks.tx.$executeRaw).toHaveBeenCalledOnce();
    });

    it.each(["CONFIRMADA", "DECLINADA", "VENCIDA", "futura", "noAceptada", "ausente"])("omite estado fresco %s", async (estado) => {
        mocks.tx.asignacionPlaza.findUnique.mockResolvedValue(estado === "ausente" ? null : {
            ...reserva, estatus: ["CONFIRMADA", "DECLINADA", "VENCIDA"].includes(estado) ? estado : "RESERVADA",
            expiraAt: estado === "futura" ? new Date(ahora.getTime() + 1) : ahora,
            postulacion: estado === "noAceptada" ? { ...post, estatus: "RECHAZADA" } : post,
        });
        expect(await expirarReservasVencidas()).toEqual({ expiradas: 0, omitidas: 1, errores: 0 });
        expect(mocks.tx.asignacionPlaza.updateMany).not.toHaveBeenCalled();
    });

    it("omite ruta desaparecida sin relectura", async () => {
        mocks.bloqueo.mockResolvedValue(null);
        expect(await expirarReservasVencidas()).toEqual({ expiradas: 0, omitidas: 1, errores: 0 });
        expect(mocks.tx.asignacionPlaza.findUnique).not.toHaveBeenCalled();
    });

    it.each(["asignacion", "post", "enlaces", "outbox"])("aisla fallo %s, sin replay de conflicto de estado", async (fallo) => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.rutas.mockResolvedValue([{ id: 80 }, { id: 81 }]);
        if (fallo === "asignacion") mocks.tx.asignacionPlaza.updateMany.mockResolvedValueOnce({ count: 0 });
        if (fallo === "post") mocks.tx.postulacion.updateMany.mockResolvedValueOnce({ count: 0 });
        if (fallo === "enlaces") mocks.tx.asignacionPlaza.findUnique.mockResolvedValueOnce({ ...reserva, vacanteId: 99 });
        if (fallo === "outbox") mocks.tx.outboxEvento.create.mockRejectedValueOnce(new Error("outbox failed"));
        expect(await expirarReservasVencidas()).toEqual({ expiradas: 1, omitidas: 0, errores: 1 });
        expect(mocks.transaction).toHaveBeenCalledTimes(2);
        await expect(mocks.transaction.mock.results[0].value).rejects.toThrow();
        expect(log).toHaveBeenCalledOnce();
    });

    it("dos workers con relecturas serializadas mock no duplican efectos (no prueba locks PostgreSQL)", async () => {
        let estado = reserva;
        let cola = Promise.resolve();
        mocks.tx.asignacionPlaza.findUnique.mockImplementation(async () => estado);
        mocks.tx.asignacionPlaza.updateMany.mockImplementation(async () => { estado = { ...reserva, estatus: "VENCIDA", version: 3 }; return { count: 1 }; });
        mocks.transaction.mockImplementation((callback) => {
            const resultado = cola.then(() => callback(mocks.tx));
            cola = resultado.then(() => undefined);
            return resultado;
        });
        expect(await Promise.all([expirarReservasVencidas(), expirarReservasVencidas()])).toEqual([
            { expiradas: 1, omitidas: 0, errores: 0 }, { expiradas: 0, omitidas: 1, errores: 0 },
        ]);
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledOnce();
        expect(mocks.tx.outboxEvento.create).toHaveBeenCalledOnce();
    });
});
