// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { procesarLoteCierreVacante } from "@/lib/trabajos/procesarCierreVacante";
import type { procesarOutboxEventos } from "@/lib/notificaciones/outboxProcessor";
import type { expirarReservasVencidas } from "@/lib/postulaciones/expirarReservas";

const { procesarCierres, procesarOutbox, expirarReservas } = vi.hoisted(() => ({
    procesarCierres: vi.fn<typeof procesarLoteCierreVacante>(),
    procesarOutbox: vi.fn<typeof procesarOutboxEventos>(),
    expirarReservas: vi.fn<typeof expirarReservasVencidas>(),
}));

vi.mock("@/lib/trabajos/procesarCierreVacante", () => ({ procesarLoteCierreVacante: procesarCierres }));
vi.mock("@/lib/notificaciones/outboxProcessor", () => ({ procesarOutboxEventos: procesarOutbox }));
vi.mock("@/lib/postulaciones/expirarReservas", () => ({ expirarReservasVencidas: expirarReservas }));

import { GET } from "./route";

const secret = "throwaway-unit-test-cron-secret";
const cierres: Awaited<ReturnType<typeof procesarLoteCierreVacante>> = {
    procesados: 3, finalizado: true, cursor: 12,
};
const outbox: Awaited<ReturnType<typeof procesarOutboxEventos>> = {
    procesados: 4, omitidos: 2, errores: 1, diferidos: 3,
};
const reservas: Awaited<ReturnType<typeof expirarReservasVencidas>> = {
    expiradas: 2, omitidas: 1, errores: 0,
};

function crearRequest(authorization = `Bearer ${secret}`) {
    return new Request("https://example.test/api/cron/process-outbox", {
        headers: { authorization },
    });
}

describe("GET /api/cron/process-outbox", () => {
    beforeEach(() => {
        vi.stubEnv("CRON_SECRET", secret);
        procesarCierres.mockReset().mockResolvedValue(cierres);
        procesarOutbox.mockReset().mockResolvedValue(outbox);
        expirarReservas.mockReset().mockResolvedValue(reservas);
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-10-05T12:00:00.000Z"));
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it.each([undefined, "", "Bearer wrong-secret", secret])(
        "rejects unauthorized headers (%s) without running any job",
        async (authorization) => {
            const request = new Request("https://example.test/api/cron/process-outbox", {
                headers: authorization === undefined ? {} : { authorization },
            });
            const response = await GET(request);

            expect(response.status).toBe(401);
            expect(procesarCierres).not.toHaveBeenCalled();
            expect(procesarOutbox).not.toHaveBeenCalled();
            expect(expirarReservas).not.toHaveBeenCalled();
        },
    );

    it.each([undefined, ""])("rejects missing or empty CRON_SECRET (%s)", async (value) => {
        vi.stubEnv("CRON_SECRET", value);

        const response = await GET(crearRequest(`Bearer ${value}`));

        expect(response.status).toBe(401);
        expect(procesarCierres).not.toHaveBeenCalled();
        expect(procesarOutbox).not.toHaveBeenCalled();
        expect(expirarReservas).not.toHaveBeenCalled();
    });

    it("returns the normal response shape including diferidos and processes all three batches of 25", async () => {
        const response = await GET(crearRequest());

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            ok: true, timestamp: "2026-10-05T12:00:00.000Z", cierres, reservas, ...outbox,
        });
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("treats a busy closure as successful and still attempts the outbox", async () => {
        const busy = { procesados: 0, finalizado: false, busy: true };
        procesarCierres.mockResolvedValue(busy);

        const response = await GET(crearRequest());

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            ok: true, timestamp: "2026-10-05T12:00:00.000Z", cierres: busy, reservas, ...outbox,
        });
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("returns 500 for a fulfilled closure error while still processing the outbox", async () => {
        const blocked = { procesados: 0, finalizado: false, error: "Cierre inconsistente" };
        procesarCierres.mockResolvedValue(blocked);

        const response = await GET(crearRequest());

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z", cierres: blocked, reservas, ...outbox,
        });
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("attempts the second job after a closure rejection and hides internal failure details", async () => {
        const error = new Error(`Prisma database credentials: ${secret}`);
        procesarCierres.mockRejectedValue(error);

        const response = await GET(crearRequest());
        const body = await response.text();

        expect(response.status).toBe(500);
        expect(JSON.parse(body)).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z",
            cierres: { error: "No se pudo procesar el cierre." }, reservas, ...outbox,
        });
        expect(body).not.toContain(secret);
        expect(body).not.toContain("Prisma");
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarCierres.mock.invocationCallOrder[0]).toBeLessThan(procesarOutbox.mock.invocationCallOrder[0]);
        expect(console.error).toHaveBeenCalledWith("Error en cola de cierres:", error);
    });

    it("returns a safe 500 when the outbox rejects and preserves successful closure results", async () => {
        const error = new Error(`Prisma connection failed: ${secret}`);
        procesarOutbox.mockRejectedValue(error);

        const response = await GET(crearRequest());
        const body = await response.text();

        expect(response.status).toBe(500);
        expect(JSON.parse(body)).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z", cierres, reservas,
            error: "No se pudo procesar la cola de notificaciones.",
        });
        expect(body).not.toContain(secret);
        expect(body).not.toContain("Prisma");
        expect(console.error).toHaveBeenCalledWith("Error en cola de notificaciones:", error);
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("reports and logs both rejected jobs without exposing either exception", async () => {
        procesarCierres.mockRejectedValue("private closure failure");
        procesarOutbox.mockRejectedValue("private outbox failure");

        const response = await GET(crearRequest());

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z",
            cierres: { error: "No se pudo procesar el cierre." },
            reservas,
            error: "No se pudo procesar la cola de notificaciones.",
        });
        expect(console.error).toHaveBeenCalledWith("Error en cola de cierres:", "private closure failure");
        expect(console.error).toHaveBeenCalledWith("Error en cola de notificaciones:", "private outbox failure");
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("returns a safe reservation error while still attempting closure and outbox jobs", async () => {
        const error = new Error(`Prisma reservation failure: ${secret}`);
        expirarReservas.mockRejectedValue(error);

        const response = await GET(crearRequest());
        const body = await response.text();

        expect(response.status).toBe(500);
        expect(JSON.parse(body)).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z", cierres, ...outbox,
            reservas: { error: "No se pudo procesar la expiración de reservas." },
        });
        expect(body).not.toContain(secret);
        expect(body).not.toContain("Prisma");
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
        expect(console.error).toHaveBeenCalledWith("Error en expiración de reservas:", error);
    });

    it("returns 500 for reservation row errors without losing successful outbox counters", async () => {
        const fallidas = { expiradas: 2, omitidas: 1, errores: 1 };
        expirarReservas.mockResolvedValue(fallidas);

        const response = await GET(crearRequest());

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z", cierres, reservas: fallidas, ...outbox,
        });
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
    });

    it("attempts and safely reports all three jobs when all reject", async () => {
        procesarCierres.mockRejectedValue("private closure failure");
        procesarOutbox.mockRejectedValue("private outbox failure");
        expirarReservas.mockRejectedValue("private reservation failure");

        const response = await GET(crearRequest());

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            ok: false, timestamp: "2026-10-05T12:00:00.000Z",
            cierres: { error: "No se pudo procesar el cierre." },
            reservas: { error: "No se pudo procesar la expiración de reservas." },
            error: "No se pudo procesar la cola de notificaciones.",
        });
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(expirarReservas).toHaveBeenCalledExactlyOnceWith(25);
        expect(console.error).toHaveBeenCalledTimes(3);
    });

    it("sanitizes unexpected dispatch exceptions in the outer catch", async () => {
        const error = new Error(`Prisma dispatch failure: ${secret}`);
        procesarOutbox.mockImplementation(() => { throw error; });

        const response = await GET(crearRequest());

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ ok: false, error: "Error al procesar cola de notificaciones." });
        expect(procesarCierres).toHaveBeenCalledExactlyOnceWith(25);
        expect(procesarOutbox).toHaveBeenCalledExactlyOnceWith(25);
        expect(console.error).toHaveBeenCalledWith("Error en cron process-outbox:", error);
    });
});
