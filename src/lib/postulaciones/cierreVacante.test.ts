import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusPostulacion, type Prisma } from "@prisma/client";
import { CAUSA_CIERRE_EMPRESA, responderPendientesAlCerrar } from "./cierreVacante";

const ahora = new Date("2026-11-05T18:00:00Z");
const vacante = { id: 3, titulo: "Prácticas", causaConclusion: CAUSA_CIERRE_EMPRESA, empresa: { usuarioId: 30, nombre_comercial: "Empresa Uno" } };

function candidatura(id: number, cambios: Partial<{ estatus: EstatusPostulacion; version: number; editableHasta: Date; sinCuenta: boolean }> = {}) {
    return {
        id, vacanteId: 3, estatus: cambios.estatus ?? EstatusPostulacion.ENVIADA, version: cambios.version ?? 1,
        editableHasta: cambios.editableHasta ?? new Date(ahora.getTime() - 60_000),
        estudiante: cambios.sinCuenta ? null : {
            id: id + 100, nombre: "Ana", apellidoPaterno: "Pérez", usuarioId: id + 200,
            usuario: { id: id + 200, correo: `estudiante${id}@example.test` },
        },
    };
}

const mocks = vi.hoisted(() => ({
    ids: vi.fn(), candidaturas: vi.fn(), cambio: vi.fn(), version: vi.fn(), evento: vi.fn(), notificacion: vi.fn(),
    outbox: vi.fn(), contactos: vi.fn(), bloqueo: vi.fn(), bandeja: vi.fn(),
}));

const tx = {
    postulacion: {
        findMany: vi.fn((args: Prisma.PostulacionFindManyArgs) => (args.select ? mocks.ids(args) : mocks.candidaturas(args))),
        updateMany: mocks.cambio,
        findUniqueOrThrow: mocks.version,
    },
    postulacionEvento: { create: mocks.evento },
    notificacion: { create: mocks.notificacion },
    outboxEvento: { create: mocks.outbox },
    solicitudContacto: { updateMany: mocks.contactos },
    $queryRaw: mocks.bloqueo,
    $executeRaw: mocks.bandeja,
} as unknown as Prisma.TransactionClient;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.cambio.mockResolvedValue({ count: 1 });
    mocks.version.mockImplementation(async ({ where }: { where: { id: number } }) => ({ version: where.id === 12 ? 4 : 2 }));
});

describe("responderPendientesAlCerrar (RN-VAC-06, RN-POS-10, DEC-067)", () => {
    it("RN-VAC-06 bloquea las pendientes y responde a todas, también a la que sigue en su gracia", async () => {
        const enGracia = candidatura(12, { estatus: EstatusPostulacion.EN_REVISION, version: 3, editableHasta: new Date(ahora.getTime() + 60_000) });
        mocks.ids.mockResolvedValue([{ id: 11 }, { id: 12 }]);
        mocks.candidaturas.mockResolvedValue([candidatura(11), enGracia]);

        expect(await responderPendientesAlCerrar(tx, vacante, ahora)).toBe(2);

        expect(mocks.ids).toHaveBeenCalledWith({
            where: { vacanteId: 3, estatus: { in: ["ENVIADA", "VISTA", "EN_REVISION"] } }, select: { id: true }, orderBy: { id: "asc" },
        });
        expect(mocks.bloqueo.mock.calls[0][0].join("?")).toContain('FOR UPDATE');
        expect(mocks.bloqueo.mock.invocationCallOrder[0]).toBeLessThan(mocks.candidaturas.mock.invocationCallOrder[0]);
        // Relee con el filtro de pendientes después del bloqueo
        expect(mocks.candidaturas.mock.calls[0][0]).toMatchObject({
            where: { id: { in: [11, 12] }, vacanteId: 3, estatus: { in: ["ENVIADA", "VISTA", "EN_REVISION"] } }, orderBy: { id: "asc" },
        });
        // DEC-067: la de la gracia también, sin la condición de que su gracia haya terminado
        expect(mocks.cambio).toHaveBeenNthCalledWith(2, {
            where: { id: 12, vacanteId: 3, version: 3, estatus: "EN_REVISION" },
            data: { estatus: "RECHAZADA", motivoResolucion: "CANCELADA_EMPRESA", resueltaAt: ahora, version: { increment: 1 } },
        });
    });

    it("RN-POS-10 cada una queda con su mensaje, el aviso en la campana y el correo en la cola", async () => {
        mocks.ids.mockResolvedValue([{ id: 11 }]);
        mocks.candidaturas.mockResolvedValue([candidatura(11)]);

        await responderPendientesAlCerrar(tx, vacante, ahora);

        expect(mocks.evento.mock.calls[0][0].data).toMatchObject({
            postulacionId: 11, secuencia: 2, tipo: "RECHAZADA", actorRol: "EMPRESA", actorId: 30,
            estatusAnterior: "ENVIADA", estatusNuevo: "RECHAZADA",
            mensajePublico: "Convocatoria concluida: La empresa dio por concluido el proceso de selección. Tu candidatura no fue seleccionada.",
        });
        expect(mocks.notificacion.mock.calls[0][0].data).toMatchObject({
            usuarioId: 211, titulo: "Proceso de selección concluido por la empresa", enlace: "/mis-postulaciones",
        });
        expect(mocks.bandeja).toHaveBeenCalledOnce();
        expect(mocks.outbox.mock.calls[0][0].data).toMatchObject({
            destinatarioEmail: "estudiante11@example.test", claveDeduplicacion: "rechazo-cierre-empresa:11:2", estado: "PENDIENTE",
        });
        expect(mocks.contactos).toHaveBeenCalledWith({
            where: { postulacionId: 11, estatus: "PENDIENTE" }, data: { estatus: "EXPIRADA", respondidaAt: ahora },
        });
    });

    it("RN-CTA-19 a una candidatura cuya cuenta ya se borró la resuelve sin avisar a nadie", async () => {
        mocks.ids.mockResolvedValue([{ id: 11 }]);
        mocks.candidaturas.mockResolvedValue([candidatura(11, { sinCuenta: true })]);

        expect(await responderPendientesAlCerrar(tx, vacante, ahora)).toBe(1);
        expect(mocks.evento).toHaveBeenCalledOnce();
        expect(mocks.notificacion).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("lo que el estudiante canceló o la empresa decidió antes del bloqueo ya no se toca", async () => {
        mocks.ids.mockResolvedValue([{ id: 11 }, { id: 12 }]);
        mocks.candidaturas.mockResolvedValue([candidatura(12)]);

        expect(await responderPendientesAlCerrar(tx, vacante, ahora)).toBe(1);
        expect(mocks.cambio).toHaveBeenCalledOnce();
        expect(mocks.cambio.mock.calls[0][0].where.id).toBe(12);
    });

    it("sin pendientes no bloquea ni escribe", async () => {
        mocks.ids.mockResolvedValue([]);

        expect(await responderPendientesAlCerrar(tx, vacante, ahora)).toBe(0);
        expect(mocks.bloqueo).not.toHaveBeenCalled();
        expect(mocks.cambio).not.toHaveBeenCalled();
    });

    it("si una candidatura cambió a pesar del bloqueo, lanza el error para deshacer todo el cierre", async () => {
        mocks.ids.mockResolvedValue([{ id: 11 }]);
        mocks.candidaturas.mockResolvedValue([candidatura(11)]);
        mocks.cambio.mockResolvedValue({ count: 0 });

        await expect(responderPendientesAlCerrar(tx, vacante, ahora)).rejects.toThrow("La candidatura cambió durante el cierre.");
        expect(mocks.evento).not.toHaveBeenCalled();
    });
});
