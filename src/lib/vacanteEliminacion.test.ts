import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { encodeId } from "@/lib/hash";
import {
    MOTIVO_HISTORIAL_RELACIONADO, MOTIVO_NOTIFICACIONES, estadoPermiteEliminar, historialQueImpideEliminar,
    vacantesEliminables, type EstadoVacanteParaEliminar,
} from "./vacanteEliminacion";

type Conteos = { postulaciones: number; asignacionesPlaza: number; trabajosCierre: number;
    publicaciones: number; solicitudesContacto: number; conversaciones: number };
const sinNada: Conteos = { postulaciones: 0, asignacionesPlaza: 0, trabajosCierre: 0,
    publicaciones: 0, solicitudesContacto: 0, conversaciones: 0 };

const mocks = vi.hoisted(() => ({
    vacantes: vi.fn<(args: Prisma.VacanteFindManyArgs) => Promise<{ id: number; _count: Conteos }[]>>(),
    correos: vi.fn<(args: Prisma.OutboxEventoFindManyArgs) => Promise<{ enlace: string | null }[]>>(),
    notificaciones: vi.fn<(args: Prisma.NotificacionFindManyArgs) => Promise<{ enlace: string | null; datos: Prisma.JsonValue }[]>>(),
}));
const db = {
    vacante: { findMany: mocks.vacantes },
    outboxEvento: { findMany: mocks.correos },
    notificacion: { findMany: mocks.notificaciones },
} as unknown as Prisma.TransactionClient;

function vacante(id: number, cambios: Partial<EstadoVacanteParaEliminar> = {}): EstadoVacanteParaEliminar {
    return { id, empresaId: 19, estatus: "ABIERTA", procesoConcluidoAt: null, causaConclusion: null, cerrada_en: null, ...cambios };
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://joby.example.test");
    mocks.vacantes.mockImplementation(async ({ where }) =>
        ((where?.id as { in: number[] }).in).map((id) => ({ id, _count: { ...sinNada } })));
    mocks.correos.mockResolvedValue([]);
    mocks.notificaciones.mockResolvedValue([]);
});

describe("RN-VAC-08 una vacante se elimina solo si no tiene historial (DEC-035)", () => {
    it.each([
        { estatus: "CERRADA" }, { procesoConcluidoAt: new Date() }, { causaConclusion: "CANCELADA_EMPRESA" }, { cerrada_en: new Date() },
    ] satisfies Partial<EstadoVacanteParaEliminar>[])("RN-VAC-08 conserva el historial de cierre %j", (cambios) => {
        expect(estadoPermiteEliminar(vacante(5, cambios))).toBe(false);
    });

    it.each(["ABIERTA", "PAUSADA", "VENCIDA"])("una vacante %s sin cierre puede revisarse para eliminar", (estatus) => {
        expect(estadoPermiteEliminar(vacante(5, { estatus }))).toBe(true);
    });

    it.each(Object.keys(sinNada) as (keyof Conteos)[])("RN-VAC-08 %s relacionadas impiden eliminar", async (relacion) => {
        mocks.vacantes.mockResolvedValue([{ id: 5, _count: { ...sinNada, [relacion]: 1 } }]);

        expect(await historialQueImpideEliminar(db, [vacante(5)])).toEqual(new Map([[5, MOTIVO_HISTORIAL_RELACIONADO]]));
        // Con relaciones ya no hace falta revisar correos ni notificaciones
        expect(mocks.correos).not.toHaveBeenCalled();
        expect(mocks.notificaciones).not.toHaveBeenCalled();
    });

    it("cuenta todas las relaciones, también postulaciones canceladas (sin filtro de estatus)", async () => {
        await historialQueImpideEliminar(db, [vacante(5)]);
        expect(mocks.vacantes).toHaveBeenCalledWith({ where: { id: { in: [5] } }, select: { id: true, _count: { select: {
            postulaciones: true, asignacionesPlaza: true, trabajosCierre: true,
            publicaciones: true, solicitudesContacto: true, conversaciones: true,
        } } } });
    });

    it("RN-VAC-08 un correo o una notificación con el enlace exacto de la vacante impiden eliminar", async () => {
        mocks.correos.mockResolvedValue([{ enlace: "https://joby.example.test/vacantes/5" }]);
        mocks.notificaciones.mockResolvedValue([{ enlace: `/empresa/candidatos/${encodeId(6)}`, datos: null }]);

        expect(await historialQueImpideEliminar(db, [vacante(5), vacante(6), vacante(7)])).toEqual(new Map([
            [5, MOTIVO_NOTIFICACIONES], [6, MOTIVO_NOTIFICACIONES],
        ]));
        const enlaces = mocks.correos.mock.calls[0][0].where?.enlace as { in: string[] };
        expect(enlaces.in).toEqual(expect.arrayContaining(["/vacantes/7", "https://joby.example.test/vacantes/7"]));
        expect(mocks.notificaciones.mock.calls[0][0].where).toEqual({ OR: [
            { datos: { path: ["vacanteId"], equals: 5 } }, { datos: { path: ["vacanteId"], equals: 6 } },
            { datos: { path: ["vacanteId"], equals: 7 } }, { enlace: enlaces },
        ] });
    });

    it("RN-VAC-08 una notificación con datos.vacanteId impide eliminar solo esa vacante", async () => {
        mocks.notificaciones.mockResolvedValue([{ enlace: "/mis-postulaciones", datos: { vacanteId: 7 } }]);
        expect(await historialQueImpideEliminar(db, [vacante(5), vacante(7)])).toEqual(new Map([[7, MOTIVO_NOTIFICACIONES]]));
    });

    it("revisa muchas vacantes con las mismas tres consultas", async () => {
        const muchas = Array.from({ length: 40 }, (_, i) => vacante(i + 1));
        expect((await vacantesEliminables(db, muchas)).size).toBe(40);
        expect(mocks.vacantes).toHaveBeenCalledOnce();
        expect(mocks.correos).toHaveBeenCalledOnce();
        expect(mocks.notificaciones).toHaveBeenCalledOnce();
    });

    it("solo revisa en la base las que no tienen historial de cierre, y sin candidatas no consulta", async () => {
        mocks.vacantes.mockResolvedValue([{ id: 2, _count: { ...sinNada } }]);
        expect(await vacantesEliminables(db, [vacante(1, { estatus: "CERRADA" }), vacante(2)])).toEqual(new Set([2]));
        expect(mocks.vacantes.mock.calls[0][0].where).toEqual({ id: { in: [2] } });

        vi.clearAllMocks();
        expect(await vacantesEliminables(db, [vacante(1, { procesoConcluidoAt: new Date() })])).toEqual(new Set());
        expect(mocks.vacantes).not.toHaveBeenCalled();
    });
});
