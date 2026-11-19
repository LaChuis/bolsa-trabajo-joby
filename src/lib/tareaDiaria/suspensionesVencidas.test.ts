import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
    const tx = {
        postulacion: { findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
        postulacionEvento: { create: vi.fn() },
        notificacion: { create: vi.fn() },
        outboxEvento: { create: vi.fn() },
        solicitudContacto: { updateMany: vi.fn() },
        $executeRaw: vi.fn(),
    };
    return {
        tx, postulaciones: vi.fn(), bloquearPostulacion: vi.fn(),
        transaccion: vi.fn(async (operacion: (cliente: typeof tx) => Promise<unknown>) => operacion(tx)),
    };
});
vi.mock("@/lib/prisma", () => ({ prisma: { postulacion: { findMany: mocks.postulaciones } } }));
vi.mock("@/lib/postulaciones/transaccion", () => ({
    ErrorProcesoSeleccion: class extends Error {}, ejecutarTransaccionSeleccion: mocks.transaccion,
    bloquearPostulacion: mocks.bloquearPostulacion,
}));

import { cerrarPostulacionesDeSuspendidas, corteSuspension, suspensionVencida } from "./suspensionesVencidas";
import { MENSAJE_VACANTE_CERRADA } from "@/lib/postulaciones/cierreVacante";

const hoy = "2026-12-01";
const ahora = new Date("2026-12-01T06:10:00.000Z"); // 01:10 en Chetumal
const presupuesto = { agotado: () => false };
// Suspendida el 1 de noviembre a las 23:30 de Chetumal: el día 30 es el 1 de diciembre
const SUSPENDIDA_AT = new Date("2026-11-02T04:30:00.000Z");

function vacante(cambios: Record<string, unknown> = {}, empresa: Record<string, unknown> = {}) {
    return {
        id: 3, empresaId: 2, titulo: "Desarrollador Junior", estatus: "PAUSADA", procesoConcluidoAt: null,
        empresa: { id: 2, usuarioId: 70, nombre_comercial: "Hotel Caribe", estatus_verificacion: "SUSPENDIDA", suspendidaAt: SUSPENDIDA_AT, ...empresa },
        ...cambios,
    };
}

function postulacion(cambios: Record<string, unknown> = {}) {
    return {
        id: 11, vacanteId: 3, estatus: "EN_REVISION", version: 4, editableHasta: new Date("2026-10-01T00:00:00.000Z"),
        estudiante: { id: 5, nombre: "Ana", apellidoPaterno: "Pérez", usuarioId: 21, usuario: { id: 21, correo: "ana@utchetumal.edu.mx" } },
        ...cambios,
    };
}

const correr = (dia = hoy) => cerrarPostulacionesDeSuspendidas({ hoy: dia, presupuesto });

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(ahora);
    mocks.transaccion.mockImplementation(async (operacion) => operacion(mocks.tx));
    mocks.postulaciones.mockResolvedValueOnce([{ id: 11 }]).mockResolvedValue([]);
    mocks.bloquearPostulacion.mockResolvedValue(vacante());
    mocks.tx.postulacion.findUnique.mockResolvedValue(postulacion());
    mocks.tx.postulacion.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.postulacion.findUniqueOrThrow.mockResolvedValue({ version: 5 });
    mocks.tx.solicitudContacto.updateMany.mockResolvedValue({ count: 0 });
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("RN-EMP-09 plazo de 30 días de una suspensión (DEC-026, DEC-061)", () => {
    it("RN-EMP-09 se cumple el día 30 de Chetumal, no el 29", () => {
        expect(suspensionVencida(SUSPENDIDA_AT, "2026-11-30")).toBe(false);
        expect(suspensionVencida(SUSPENDIDA_AT, "2026-12-01")).toBe(true);
        expect(suspensionVencida(SUSPENDIDA_AT, "2026-12-15")).toBe(true);
    });

    it("RN-EMP-09 el corte es el inicio del día 29 anterior, en hora de Chetumal", () => {
        // Inicio del 2 de noviembre en Chetumal (UTC-5)
        expect(corteSuspension(hoy)).toEqual(new Date("2026-11-02T05:00:00.000Z"));
        expect(SUSPENDIDA_AT < corteSuspension(hoy)).toBe(true);
        expect(SUSPENDIDA_AT < corteSuspension("2026-11-30")).toBe(false);
    });
});

describe("RN-EMP-09, RN-ADM-04 cierre de las postulaciones de una empresa suspendida", () => {
    it("RN-ADM-04 busca postulaciones en proceso de vacantes sin concluir de empresas suspendidas antes del corte", async () => {
        await correr();
        expect(mocks.postulaciones).toHaveBeenCalledWith({
            where: {
                id: { gt: 0 },
                estatus: { in: ["ENVIADA", "VISTA", "EN_REVISION"] },
                vacante: { procesoConcluidoAt: null, empresa: { estatus_verificacion: "SUSPENDIDA", suspendidaAt: { lt: corteSuspension(hoy) } } },
            },
            select: { id: true }, orderBy: { id: "asc" }, take: 100,
        });
    });

    it("RN-EMP-09 el día 30 pasa a «No seleccionada» con el mensaje neutro, aviso en la campana y correo; lo firma la escuela", async () => {
        expect(await correr()).toEqual({ procesados: 1, fallidos: 0, omitidos: 0, incompleto: false });
        expect(mocks.bloquearPostulacion).toHaveBeenCalledWith(mocks.tx, 11);
        expect(mocks.tx.postulacion.updateMany).toHaveBeenCalledWith({
            where: { id: 11, vacanteId: 3, version: 4, estatus: "EN_REVISION", editableHasta: { lte: ahora } },
            data: { estatus: "RECHAZADA", motivoResolucion: "EMPRESA_SUSPENDIDA", resueltaAt: ahora, version: { increment: 1 } },
        });
        expect(mocks.tx.postulacionEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            tipo: "RECHAZADA", actorRol: "ADMIN", actorId: null, mensajePublico: MENSAJE_VACANTE_CERRADA, autorMensaje: "JOBY",
        }) });
        expect(mocks.tx.notificacion.create).toHaveBeenCalledWith({ data: expect.objectContaining({ usuarioId: 21, titulo: "La vacante se cerró" }) });
        const correo = mocks.tx.outboxEvento.create.mock.calls[0][0].data;
        expect(correo).toMatchObject({ destinatarioEmail: "ana@utchetumal.edu.mx", claveDeduplicacion: "rechazo-empresa-suspendida:11:5" });
        // Nunca el motivo de la suspensión
        expect(JSON.stringify(mocks.tx.outboxEvento.create.mock.calls)).not.toMatch(/motivo/i);
    });

    it.each([
        ["la escuela levantó la suspensión", vacante({}, { estatus_verificacion: "APROBADA", suspendidaAt: null })],
        ["la suspensión todavía no cumple 30 días", vacante({}, { suspendidaAt: new Date("2026-11-03T15:00:00.000Z") })],
        ["la vacante ya se concluyó (cerrada, retirada o empresa desactivada)", vacante({ procesoConcluidoAt: new Date() })],
    ])("RN-EMP-09 no cierra nada si %s", async (_caso, fila) => {
        mocks.bloquearPostulacion.mockResolvedValue(fila);
        expect(await correr()).toEqual({ procesados: 0, fallidos: 0, omitidos: 1, incompleto: false });
        expect(mocks.tx.postulacion.updateMany).not.toHaveBeenCalled();
        expect(mocks.tx.outboxEvento.create).not.toHaveBeenCalled();
    });

    it.each(["ACEPTADA", "RECHAZADA", "CANCELADA"])("RN-EMP-09 una postulación %s ya tiene respuesta: no cambia", async (estatus) => {
        mocks.tx.postulacion.findUnique.mockResolvedValue(postulacion({ estatus }));
        expect(await correr()).toEqual({ procesados: 0, fallidos: 0, omitidos: 1, incompleto: false });
        expect(mocks.tx.postulacion.updateMany).not.toHaveBeenCalled();
    });

    it("RN-CTA-19 si la cuenta del estudiante ya se borró, la cierra sin avisar a nadie", async () => {
        mocks.tx.postulacion.findUnique.mockResolvedValue(postulacion({ estudiante: null }));
        expect(await correr()).toEqual({ procesados: 1, fallidos: 0, omitidos: 0, incompleto: false });
        expect(mocks.tx.notificacion.create).not.toHaveBeenCalled();
        expect(mocks.tx.outboxEvento.create).not.toHaveBeenCalled();
    });

    it("una postulación que falla se anota y no detiene a las demás", async () => {
        mocks.postulaciones.mockReset();
        mocks.postulaciones.mockResolvedValueOnce([{ id: 11 }, { id: 12 }]).mockResolvedValue([]);
        mocks.bloquearPostulacion.mockRejectedValueOnce(new Error("bloqueo")).mockResolvedValue(vacante());
        mocks.tx.postulacion.findUnique.mockResolvedValue(postulacion({ id: 12 }));
        expect(await correr()).toEqual({ procesados: 1, fallidos: 1, omitidos: 0, incompleto: false });
    });
});
