import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Empresa, Prisma, Vacante } from "@prisma/client";
import type { bloquearCuentaActor } from "@/lib/postulaciones/transaccion";
import type { getSession } from "@/lib/session";
import type { sendEmail } from "@/lib/mail";
import type { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import type { revalidatePath } from "next/cache";
import { encodeId } from "@/lib/hash";

type EmpresaLeida = Pick<Empresa, "id" | "usuarioId" | "estatus_verificacion" | "updatedAt" | "rfc" | "razon_social" | "estado" | "municipio" | "contactoAutorizado"> & {
    constanciaFiscal: { resultado: "VALIDADA" };
};
type TxPrueba = {
    $queryRaw: (sql: TemplateStringsArray, ...valores: unknown[]) => Promise<unknown>;
    user: { findUnique: (args: Prisma.UserFindUniqueArgs) => Promise<{ correo: string } | null> };
    empresa: {
        findUnique: (args: Prisma.EmpresaFindUniqueArgs) => Promise<EmpresaLeida | null>;
        findMany: (args: Prisma.EmpresaFindManyArgs) => Promise<{ id: number }[]>;
        updateMany: (args: Prisma.EmpresaUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    vacante: {
        findUnique: (args: Prisma.VacanteFindUniqueArgs) => Promise<Vacante | null>;
        findMany: (args: Prisma.VacanteFindManyArgs) => Promise<{ id: number }[]>;
        updateMany: (args: Prisma.VacanteUpdateManyArgs) => Promise<Prisma.BatchPayload>;
        deleteMany: (args: Prisma.VacanteDeleteManyArgs) => Promise<Prisma.BatchPayload>;
        create: (args: Prisma.VacanteCreateArgs) => Promise<void>;
    };
    postulacion: {
        updateMany: (args: Prisma.PostulacionUpdateManyArgs) => Promise<Prisma.BatchPayload>;
        count: (args: Prisma.PostulacionCountArgs) => Promise<number>;
        findMany: (args: Prisma.PostulacionFindManyArgs) => Promise<{ id: number }[]>;
    };
    asignacionPlaza: {
        count: (args: Prisma.AsignacionPlazaCountArgs) => Promise<number>;
        updateMany: (args: Prisma.AsignacionPlazaUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    trabajoCierre: {
        findFirst: (args: Prisma.TrabajoCierreFindFirstArgs) => Promise<{ id: number } | null>;
        count: (args: Prisma.TrabajoCierreCountArgs) => Promise<number>;
        create: (args: Prisma.TrabajoCierreCreateArgs) => Promise<void>;
    };
    publicacion: { count: (args: Prisma.PublicacionCountArgs) => Promise<number> };
    solicitudContacto: { count: (args: Prisma.SolicitudContactoCountArgs) => Promise<number> };
    conversacion: { count: (args: Prisma.ConversacionCountArgs) => Promise<number> };
    notificacion: { count: (args: Prisma.NotificacionCountArgs) => Promise<number> };
    outboxEvento: {
        count: (args: Prisma.OutboxEventoCountArgs) => Promise<number>;
        updateMany: (args: Prisma.OutboxEventoUpdateManyArgs) => Promise<Prisma.BatchPayload>;
        create: (args: Prisma.OutboxEventoCreateArgs) => Promise<void>;
    };
    documentoVerificacionEmpresa: {
        findUnique: (args: Prisma.DocumentoVerificacionEmpresaFindUniqueArgs) => Promise<{
            archivoBase64: string | null; archivoSubidoAt: Date | null; resultado: "PENDIENTE" | "VALIDADA";
        } | null>;
        updateMany: (args: Prisma.DocumentoVerificacionEmpresaUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    historialComunicacion: { create: (args: Prisma.HistorialComunicacionCreateArgs) => Promise<void> };
};

const mocks = vi.hoisted(() => ({
    session: vi.fn<typeof getSession>(),
    actor: vi.fn<typeof bloquearCuentaActor>(),
    raw: vi.fn<TxPrueba["$queryRaw"]>(),
    correoUsuario: vi.fn<TxPrueba["user"]["findUnique"]>(),
    empresa: vi.fn<TxPrueba["empresa"]["findUnique"]>(),
    empresas: vi.fn<TxPrueba["empresa"]["findMany"]>(),
    actualizarEmpresa: vi.fn<TxPrueba["empresa"]["updateMany"]>(),
    vacante: vi.fn<TxPrueba["vacante"]["findUnique"]>(),
    vacantes: vi.fn<TxPrueba["vacante"]["findMany"]>(),
    actualizarVacante: vi.fn<TxPrueba["vacante"]["updateMany"]>(),
    eliminarVacante: vi.fn<TxPrueba["vacante"]["deleteMany"]>(),
    crearVacante: vi.fn<TxPrueba["vacante"]["create"]>(),
    postulaciones: vi.fn<TxPrueba["postulacion"]["count"]>(),
    actualizarPostulaciones: vi.fn<TxPrueba["postulacion"]["updateMany"]>(),
    actualizarAsignaciones: vi.fn<TxPrueba["asignacionPlaza"]["updateMany"]>(),
    idsPostulaciones: vi.fn<TxPrueba["postulacion"]["findMany"]>(),
    ocupacion: vi.fn<TxPrueba["asignacionPlaza"]["count"]>(),
    trabajos: vi.fn<TxPrueba["trabajoCierre"]["count"]>(),
    crearTrabajo: vi.fn<TxPrueba["trabajoCierre"]["create"]>(),
    trabajoActivo: vi.fn<TxPrueba["trabajoCierre"]["findFirst"]>(),
    commit: vi.fn<() => void>(),
    abort: vi.fn<() => void>(),
    publicaciones: vi.fn<TxPrueba["publicacion"]["count"]>(),
    solicitudes: vi.fn<TxPrueba["solicitudContacto"]["count"]>(),
    conversaciones: vi.fn<TxPrueba["conversacion"]["count"]>(),
    notificaciones: vi.fn<TxPrueba["notificacion"]["count"]>(),
    correos: vi.fn<TxPrueba["outboxEvento"]["count"]>(),
    outbox: vi.fn<TxPrueba["outboxEvento"]["updateMany"]>(),
    crearOutbox: vi.fn<TxPrueba["outboxEvento"]["create"]>(),
    documento: vi.fn<TxPrueba["documentoVerificacionEmpresa"]["findUnique"]>(),
    documentos: vi.fn<TxPrueba["documentoVerificacionEmpresa"]["updateMany"]>(),
    historial: vi.fn<TxPrueba["historialComunicacion"]["create"]>(),
    email: vi.fn<typeof sendEmail>(),
    revalidar: vi.fn<typeof revalidatePath>(),
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: vi.fn<typeof getUsuarioAutenticado>() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidar }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.email }));
vi.mock("@/lib/prisma", () => ({ prisma: { empresa: {
    findUnique: vi.fn<(args: Prisma.EmpresaFindUniqueArgs) => Promise<null>>().mockResolvedValue(null),
} } }));
vi.mock("@/lib/postulaciones/transaccion", async (importOriginal) => {
    const original = await importOriginal<typeof import("@/lib/postulaciones/transaccion")>();
    const tx: TxPrueba = {
        $queryRaw: mocks.raw,
        user: { findUnique: mocks.correoUsuario },
        empresa: { findUnique: mocks.empresa, findMany: mocks.empresas, updateMany: mocks.actualizarEmpresa },
        vacante: { findUnique: mocks.vacante, findMany: mocks.vacantes, updateMany: mocks.actualizarVacante,
            deleteMany: mocks.eliminarVacante, create: mocks.crearVacante },
        postulacion: { count: mocks.postulaciones, findMany: mocks.idsPostulaciones, updateMany: mocks.actualizarPostulaciones },
        asignacionPlaza: { count: mocks.ocupacion, updateMany: mocks.actualizarAsignaciones },
        trabajoCierre: { count: mocks.trabajos, create: mocks.crearTrabajo, findFirst: mocks.trabajoActivo },
        publicacion: { count: mocks.publicaciones },
        solicitudContacto: { count: mocks.solicitudes },
        conversacion: { count: mocks.conversaciones },
        notificacion: { count: mocks.notificaciones },
        outboxEvento: { count: mocks.correos, updateMany: mocks.outbox, create: mocks.crearOutbox },
        documentoVerificacionEmpresa: { findUnique: mocks.documento, updateMany: mocks.documentos },
        historialComunicacion: { create: mocks.historial },
    };
    return { ...original, bloquearCuentaActor: mocks.actor,
        ejecutarTransaccionSeleccion: async <T>(callback: (tx: TxPrueba) => Promise<T>) => {
            try {
                const resultado = await callback(tx);
                mocks.commit();
                return resultado;
            } catch (error) {
                mocks.abort();
                throw error;
            }
        } };
});

import { cambiarEstatusVacanteAction, cerrarVacanteAction, concluirSeleccionVacanteAction, crearVacanteAction, editarVacanteAction, eliminarVacanteAction, extenderVacanteAction } from "./vacantes";
import { aprobarEmpresa, enviarCambioDesdeAprobada, reactivarEmpresa, rechazarEmpresa, revisarConstanciaFiscal, solicitarCorreccion, suspenderEmpresa } from "./adminEmpresas";
import { sincronizarVacantesVencidas } from "@/lib/vacanteEstatus.server";
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion";

const fecha = new Date(2026, 5, 15, 12);
const empresa: EmpresaLeida = { id: 19, usuarioId: 7, estatus_verificacion: "APROBADA", updatedAt: fecha,
    rfc: "AAA010101AAA", razon_social: "Empresa", estado: "Quintana Roo", municipio: "Chetumal",
    contactoAutorizado: true, constanciaFiscal: { resultado: "VALIDADA" } };
const vacante: Vacante = {
    id: 5, empresaId: 19, titulo: "Desarrollador", descripcion: "Una descripcion suficientemente detallada",
    tipo_contrato: "ESTADIA", modalidad: "PRESENCIAL", estado: "Quintana Roo", municipio: "Chetumal",
    horario: null, habilidades_req: ["React"], idiomas_req: [], sueldo_min: null, sueldo_max: null,
    estatus: "ABIERTA", fecha_limite: new Date(2099, 5, 20), cerrada_en: null, numPosiciones: 4,
    procesoConcluidoAt: null, causaConclusion: null, createdAt: fecha, updatedAt: fecha,
};
const datos = { titulo: vacante.titulo, descripcion: vacante.descripcion, tipo_contrato: vacante.tipo_contrato,
    modalidad: vacante.modalidad, estado: vacante.estado, municipio: vacante.municipio,
    habilidades_req: vacante.habilidades_req, idiomas_req: [], fecha_limite: "2099-06-20" };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.session.mockResolvedValue({ userId: 7 });
    mocks.correoUsuario.mockResolvedValue({ correo: "empresa@example.test" });
    mocks.actor.mockImplementation(async (_tx, actor) => ({ id: 7, rol: actor.rol, estadoCuenta: "ACTIVA" as const, deletedAt: null, verifiedAt: fecha,
        empresa: actor.rol === "EMPRESA" ? { id: 19 } : null, estudiante: null,
        admin: actor.rol === "ADMIN" ? { id: 3, esSuperAdmin: true } : null }));
    mocks.empresa.mockResolvedValue(empresa);
    mocks.empresas.mockResolvedValue([{ id: 19 }]);
    mocks.vacante.mockResolvedValue(vacante);
    mocks.vacantes.mockResolvedValue([{ id: 5 }]);
    mocks.actualizarEmpresa.mockResolvedValue({ count: 1 });
    mocks.actualizarVacante.mockResolvedValue({ count: 1 });
    mocks.eliminarVacante.mockResolvedValue({ count: 1 });
    mocks.documentos.mockResolvedValue({ count: 1 });
    mocks.outbox.mockResolvedValue({ count: 1 });
    mocks.postulaciones.mockResolvedValue(0);
    mocks.idsPostulaciones.mockResolvedValue([{ id: 8 }]);
    mocks.ocupacion.mockResolvedValue(2);
    mocks.trabajos.mockResolvedValue(0);
    mocks.trabajoActivo.mockResolvedValue(null);
    mocks.publicaciones.mockResolvedValue(0);
    mocks.solicitudes.mockResolvedValue(0);
    mocks.conversaciones.mockResolvedValue(0);
    mocks.notificaciones.mockResolvedValue(0);
    mocks.correos.mockResolvedValue(0);
});

describe("Phase2 vacantes", () => {
    it("preserva capacidad omitida y cuenta ocupacion real despues del bloqueo", async () => {
        expect((await editarVacanteAction(5, datos)).success).toBe(true);
        expect(mocks.actualizarVacante).toHaveBeenCalledWith({ where: {
            id: 5, empresaId: 19, updatedAt: fecha, estatus: "ABIERTA", procesoConcluidoAt: null,
        }, data: expect.objectContaining({ numPosiciones: 4 }) });
        expect(mocks.ocupacion).toHaveBeenCalledWith({ where: { vacanteId: 5,
            OR: [{ estatus: "CONFIRMADA" }, { estatus: "RESERVADA", expiraAt: { gt: expect.any(Date) } }] } });
        expect(mocks.raw.mock.calls.map(([sql]) => sql.join("?"))).toEqual([
            'SELECT id FROM "Empresa" WHERE id = ? FOR UPDATE',
            'SELECT id FROM "Vacante" WHERE id = ? AND "empresaId" = ? FOR UPDATE',
        ]);
        expect(mocks.ocupacion.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.raw.mock.invocationCallOrder[1]);
    });
    it("rechaza capacidad menor que ocupacion y contrato con postulaciones", async () => {
        expect((await editarVacanteAction(5, { ...datos, numPosiciones: 1 })).success).toBe(false);
        mocks.postulaciones.mockResolvedValue(1);
        expect((await editarVacanteAction(5, { ...datos, tipo_contrato: "MEDIO_TIEMPO" })).success).toBe(false);
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
    });
    it("rechaza sueldos negativos, decimales e incoherentes sin escribir", async () => {
        for (const sueldo of [
            { sueldo_min: -5 },
            { sueldo_min: 12.5 },
            { sueldo_min: 20000, sueldo_max: 10000 },
        ]) {
            expect((await crearVacanteAction({ ...datos, ...sueldo })).success).toBe(false);
        }
        expect(mocks.crearVacante).not.toHaveBeenCalled();
    });
    it("normaliza texto y rechaza requisitos vacíos", async () => {
        expect((await crearVacanteAction({ ...datos, titulo: "  Desarrollador Backend Junior  " })).success).toBe(true);
        expect(mocks.crearVacante).toHaveBeenCalledWith({
            data: expect.objectContaining({ titulo: "Desarrollador Backend Junior" }),
        });
        expect((await crearVacanteAction({ ...datos, titulo: "     " })).success).toBe(false);
        expect((await crearVacanteAction({ ...datos, habilidades_req: [""], idiomas_req: [] })).success).toBe(false);
        expect(mocks.crearVacante).toHaveBeenCalledTimes(1);
    });
    it("rechaza fechas de calendario inexistentes al crear", async () => {
        expect((await crearVacanteAction({ ...datos, fecha_limite: "2099-02-30" })).success).toBe(false);
        expect(mocks.crearVacante).not.toHaveBeenCalled();
    });
    it("RN-GEN-04 a las 20:00 de Chetumal acepta mañana y la guarda a las 00:00Z", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-11-04T01:00:00.000Z")); // 3 nov, 20:00 en Chetumal; 4 nov en UTC
        try {
            expect((await crearVacanteAction({ ...datos, fecha_limite: "2026-11-04" })).success).toBe(true);
            expect(mocks.crearVacante).toHaveBeenCalledWith({
                data: expect.objectContaining({ fecha_limite: new Date("2026-11-04T00:00:00.000Z") }),
            });
            expect((await crearVacanteAction({ ...datos, fecha_limite: "2026-11-03" })).success).toBe(false);
            expect(await extenderVacanteAction(5, "2026-11-04")).toMatchObject({ success: true });
            expect(mocks.actualizarVacante).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ fecha_limite: new Date("2026-11-04T00:00:00.000Z") }),
            }));
        } finally {
            vi.useRealTimers();
        }
    });
    it("RN-VAC-04 al editar conserva la fecha guardada a las 05:00Z como la misma fecha", async () => {
        mocks.vacante.mockResolvedValue({ ...vacante, fecha_limite: new Date("2099-06-20T05:00:00.000Z") });
        expect((await editarVacanteAction(5, datos)).success).toBe(true);
        expect(mocks.actualizarVacante).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ fecha_limite: new Date("2099-06-20T00:00:00.000Z") }),
        }));
    });
    it("exige fecha nueva cuando la original ya venció", async () => {
        mocks.vacante.mockResolvedValue({ ...vacante, fecha_limite: new Date(2020, 0, 1) });
        expect((await editarVacanteAction(5, { ...datos, fecha_limite: "2020-01-01" })).success).toBe(false);
        expect((await editarVacanteAction(5, { ...datos, fecha_limite: "2099-07-01" })).success).toBe(true);
        expect(mocks.actualizarVacante).toHaveBeenCalledTimes(1);
    });
    it("extender distingue vacío de inválido y rechaza fechas irreales", async () => {
        expect(await extenderVacanteAction(5, "")).toEqual({
            success: false,
            error: expect.stringContaining("Selecciona la fecha"),
        });
        expect(await extenderVacanteAction(5, "2099-02-30")).toEqual({
            success: false,
            error: expect.stringContaining("como mínimo mañana"),
        });
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
    });
    it("crear conserva default 1 y exige aprobacion fresca", async () => {
        expect((await crearVacanteAction(datos)).success).toBe(true);
        expect(mocks.crearVacante).toHaveBeenCalledWith({ data: expect.objectContaining({ numPosiciones: 1 }) });
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "SUSPENDIDA" });
        expect((await crearVacanteAction(datos)).success).toBe(false);
        expect(mocks.crearVacante).toHaveBeenCalledTimes(1);
    });
    it("no exige aprobacion para pausar/cerrar ni concluye reservas", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "REQUIERE_CAMBIOS" });
        expect((await cambiarEstatusVacanteAction(5, "PAUSADA")).success).toBe(true);
        expect((await cerrarVacanteAction(5)).success).toBe(true);
        expect(mocks.actualizarVacante.mock.calls[1][0].data).toEqual({ estatus: "CERRADA", cerrada_en: expect.any(Date) });
        expect(mocks.ocupacion).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
    });
    it("impide reapertura indirecta de procesos concluidos", async () => {
        mocks.vacante.mockResolvedValue({ ...vacante, estatus: "PAUSADA", procesoConcluidoAt: fecha });
        expect((await cambiarEstatusVacanteAction(5, "ABIERTA")).success).toBe(false);
        expect((await extenderVacanteAction(5, "2099-07-20")).success).toBe(false);
        expect((await editarVacanteAction(5, datos)).success).toBe(false);
        expect(mocks.postulaciones).not.toHaveBeenCalled();
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
    });
    it("CAS fallido retorna conflicto y errores de DB no se filtran", async () => {
        mocks.actualizarVacante.mockResolvedValue({ count: 0 });
        expect((await editarVacanteAction(5, datos)).error).toContain("cambió");
        mocks.actualizarVacante.mockRejectedValue(new Error("Prisma SECRET"));
        expect((await editarVacanteAction(5, datos)).error).not.toContain("SECRET");
    });
    it.each(["ABIERTA", "PAUSADA", "VENCIDA"] satisfies Vacante["estatus"][])("borrado permite %s sin historial despues de locks y conteos", async (estatus) => {
        mocks.vacante.mockResolvedValue({ ...vacante, estatus });
        mocks.ocupacion.mockResolvedValue(0);
        expect((await eliminarVacanteAction(5)).success).toBe(true);
        expect(mocks.raw.mock.calls.map(([sql]) => sql.join("?"))).toEqual([
            'SELECT id FROM "Empresa" WHERE id = ? FOR UPDATE',
            'SELECT id FROM "Vacante" WHERE id = ? AND "empresaId" = ? FOR UPDATE',
            'SELECT id FROM "Postulacion" WHERE "vacanteId" = ? ORDER BY id FOR UPDATE',
            'SELECT id FROM "AsignacionPlaza" WHERE "vacanteId" = ? ORDER BY id FOR UPDATE',
        ]);
        for (const contador of [mocks.postulaciones, mocks.ocupacion, mocks.trabajos, mocks.publicaciones,
            mocks.solicitudes, mocks.conversaciones]) {
            expect(contador).toHaveBeenCalledWith({ where: { vacanteId: 5 } });
            expect(contador.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.raw.mock.invocationCallOrder[3]);
            expect(contador.mock.invocationCallOrder[0]).toBeLessThan(mocks.eliminarVacante.mock.invocationCallOrder[0]);
        }
        expect(mocks.eliminarVacante).toHaveBeenCalledWith({ where: { id: 5, empresaId: 19,
            updatedAt: fecha, estatus, procesoConcluidoAt: null } });
        expect(mocks.outbox).not.toHaveBeenCalled();
    });
    it.each([
        { estatus: "CERRADA" }, { procesoConcluidoAt: fecha }, { causaConclusion: "CUPO_CUBIERTO" }, { cerrada_en: fecha },
    ] satisfies Partial<Vacante>[])("borrado conserva historia de cierre %j", async (historia) => {
        mocks.vacante.mockResolvedValue({ ...vacante, ...historia });
        expect((await eliminarVacanteAction(5)).success).toBe(false);
        expect(mocks.eliminarVacante).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
    });
    it.each(["postulaciones", "ocupacion", "trabajos", "publicaciones", "solicitudes", "conversaciones",
        "correos", "notificaciones"] as const)("borrado conserva cualquier referencia %s sin efectos", async (referencia) => {
        mocks.ocupacion.mockResolvedValue(0);
        mocks[referencia].mockResolvedValue(1);
        expect((await eliminarVacanteAction(5)).success).toBe(false);
        expect(mocks.eliminarVacante).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
        if (referencia === "postulaciones" || referencia === "ocupacion") {
            // Sin filtro de estatus: incluye canceladas, vencidas y revocadas.
            expect(mocks[referencia]).toHaveBeenCalledWith({ where: { vacanteId: 5 } });
        }
        if (referencia !== "correos" && referencia !== "notificaciones") {
            expect(mocks.correos).not.toHaveBeenCalled();
            expect(mocks.notificaciones).not.toHaveBeenCalled();
        }
    });
    it("referencias sin FK usan vacanteId JSON y enlaces exactos sin titulo ni estado", async () => {
        mocks.ocupacion.mockResolvedValue(0);
        expect((await eliminarVacanteAction(5)).success).toBe(true);
        const enlaces = mocks.correos.mock.calls[0][0].where?.enlace;
        expect(enlaces).toEqual({ in: expect.arrayContaining([`/empresa/candidatos/${encodeId(5)}`, "/vacantes/5"]) });
        expect(mocks.correos.mock.calls[0][0].where).toEqual({ enlace: enlaces });
        expect(mocks.notificaciones).toHaveBeenCalledWith({ where: { OR: [
            { datos: { path: ["vacanteId"], equals: 5 } }, { enlace: enlaces },
        ] } });
    });
    it("borrado CAS fallido no revalida ni omite correos", async () => {
        mocks.ocupacion.mockResolvedValue(0);
        mocks.eliminarVacante.mockResolvedValue({ count: 0 });
        expect((await eliminarVacanteAction(5)).error).toContain("cambió");
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
    });
    it("cierre repetido conserva timestamp y conclusion sin mutaciones ni trabajos nuevos", async () => {
        mocks.vacante.mockResolvedValue({ ...vacante, estatus: "CERRADA", cerrada_en: fecha,
            procesoConcluidoAt: fecha, causaConclusion: "CUPO_CUBIERTO" });
        expect(await cerrarVacanteAction(5)).toEqual({ success: true, message: "La recepción de postulaciones ya estaba cerrada." });
        expect(await cerrarVacanteAction(5)).toEqual({ success: true, message: "La recepción de postulaciones ya estaba cerrada." });
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.trabajos).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.ocupacion).not.toHaveBeenCalled();
        expect(mocks.crearOutbox).not.toHaveBeenCalled();
    });
    it.each(["PAUSADA", "ABIERTA"] as const)("cierre repetido de %s historica concluida no sobrescribe estado ni timestamps", async (estatus) => {
        mocks.vacante.mockResolvedValue({ ...vacante, estatus, cerrada_en: fecha,
            procesoConcluidoAt: fecha, causaConclusion: "CANCELADA_EMPRESA" });

        for (let intento = 0; intento < 2; intento++) {
            expect(await cerrarVacanteAction(5)).toEqual({ success: true, message: "La recepción de postulaciones ya estaba cerrada." });
        }
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.actualizarPostulaciones).not.toHaveBeenCalled();
        expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
        expect(mocks.trabajoActivo).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.ocupacion).not.toHaveBeenCalled();
        expect(mocks.crearOutbox).not.toHaveBeenCalled();
        expect(mocks.commit).toHaveBeenCalledTimes(2);
    });
    it("actor revocado y propiedad fresca impiden escribir", async () => {
        mocks.actor.mockRejectedValueOnce(new ErrorProcesoSeleccion("Cuenta revocada"));
        expect((await cerrarVacanteAction(5)).error).toBe("Cuenta revocada");
        mocks.vacante.mockResolvedValue(null);
        expect((await cerrarVacanteAction(5)).success).toBe(false);
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
    });
});

describe("conclusion formal y cierre de recepcion", () => {
    it.each(["ABIERTA", "PAUSADA", "VENCIDA", "CERRADA"] satisfies Vacante["estatus"][])(
        "concluye desde %s con CAS y job incluyendo candidaturas en gracia", async (estatus) => {
            mocks.vacante.mockResolvedValue({ ...vacante, estatus, cerrada_en: estatus === "CERRADA" ? fecha : null });
            mocks.postulaciones.mockResolvedValue(3);
            expect(await concluirSeleccionVacanteAction(5)).toEqual({ success: true,
                message: "Selección concluida. Las ofertas emitidas conservan su plazo original de confirmación." });
            expect(mocks.actor).toHaveBeenCalledWith(expect.anything(), { usuarioId: 7, rol: "EMPRESA" });
            expect(mocks.empresa).toHaveBeenCalledWith({ where: { id: 19, usuarioId: 7 } });
            expect(mocks.raw.mock.calls.map(([sql]) => sql.join("?"))).toEqual([
                'SELECT id FROM "Empresa" WHERE id = ? FOR UPDATE',
                'SELECT id FROM "Vacante" WHERE id = ? AND "empresaId" = ? FOR UPDATE',
            ]);
            const ahora = mocks.actualizarVacante.mock.calls[0][0].data.procesoConcluidoAt;
            expect(ahora).toBeInstanceOf(Date);
            expect(mocks.actualizarVacante).toHaveBeenCalledWith({ where: {
                id: 5, empresaId: 19, updatedAt: fecha, estatus, procesoConcluidoAt: null,
            }, data: { procesoConcluidoAt: ahora, causaConclusion: "CANCELADA_EMPRESA", estatus: "CERRADA",
                cerrada_en: estatus === "CERRADA" ? fecha : ahora } });
            expect(mocks.postulaciones).toHaveBeenCalledWith({ where: {
                vacanteId: 5, estatus: { in: ["ENVIADA", "VISTA", "EN_REVISION"] },
            } });
            expect(mocks.postulaciones.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.raw.mock.invocationCallOrder[1]);
            expect(mocks.crearTrabajo).toHaveBeenCalledWith({ data: {
                vacanteId: 5, estado: "PENDIENTE", version: 1, totalAfectadas: 3,
            } });
            expect(mocks.crearTrabajo.mock.invocationCallOrder[0]).toBeLessThan(mocks.commit.mock.invocationCallOrder[0]);
            expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
            expect(mocks.actualizarPostulaciones).not.toHaveBeenCalled();
            expect(mocks.ocupacion).not.toHaveBeenCalled();
            expect(mocks.crearOutbox).not.toHaveBeenCalled();
            expect(mocks.revalidar.mock.calls).toEqual([
                ["/empresa/vacantes"],
                ["/inicio"],
                ["/empresa/inicio"],
                ["/empresa/candidatos/[vacanteHashId]", "page"],
                ["/perfil-estudiante-snapshot/[id]", "page"],
                ["/mis-postulaciones"],
            ]);
            for (const orden of mocks.revalidar.mock.invocationCallOrder) {
                expect(orden).toBeGreaterThan(mocks.commit.mock.invocationCallOrder[0]);
            }
        });

    it.each([1, 4, 99])("conclusion no depende de capacidad %s ni modifica ofertas y confirmadas", async (numPosiciones) => {
        mocks.vacante.mockResolvedValue({ ...vacante, numPosiciones });
        expect((await concluirSeleccionVacanteAction(5)).success).toBe(true);
        expect(mocks.actualizarVacante.mock.calls[0][0].data).not.toHaveProperty("numPosiciones");
        expect(mocks.ocupacion).not.toHaveBeenCalled();
        expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
        expect(mocks.actualizarPostulaciones).not.toHaveBeenCalled();
    });

    it.each(["ABIERTA", "PAUSADA", "VENCIDA", "CERRADA"] satisfies Vacante["estatus"][])(
        "conclusion repetida preserva metadata incluso estado historico %s", async (estatus) => {
            mocks.vacante.mockResolvedValue({ ...vacante, estatus, procesoConcluidoAt: fecha,
                causaConclusion: "CUPO_CUBIERTO", cerrada_en: fecha });
            for (let intento = 0; intento < 2; intento++) {
                expect(await concluirSeleccionVacanteAction(5)).toEqual({ success: true,
                    message: "La selección de candidatos ya había concluido." });
            }
            expect(mocks.actualizarVacante).not.toHaveBeenCalled();
            expect(mocks.trabajoActivo).not.toHaveBeenCalled();
            expect(mocks.crearTrabajo).not.toHaveBeenCalled();
            expect(mocks.postulaciones).not.toHaveBeenCalled();
            expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
        });

    it.each(["SIN_ENVIAR", "PENDIENTE", "REQUIERE_CAMBIOS", "RECHAZADA", "SUSPENDIDA"] satisfies Empresa["estatus_verificacion"][])(
        "requiere APROBADA fresca y rechaza %s antes de escribir", async (estatus_verificacion) => {
            mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion });
            expect((await concluirSeleccionVacanteAction(5)).error).toContain("verificadas");
            expect(mocks.vacante).not.toHaveBeenCalled();
            expect(mocks.actualizarVacante).not.toHaveBeenCalled();
            expect(mocks.crearTrabajo).not.toHaveBeenCalled();
            expect(mocks.revalidar).not.toHaveBeenCalled();
        });

    it("sesion ausente o actor revocado impiden conclusion", async () => {
        mocks.session.mockResolvedValueOnce(null);
        expect((await concluirSeleccionVacanteAction(5)).success).toBe(false);
        expect(mocks.actor).not.toHaveBeenCalled();
        mocks.actor.mockRejectedValueOnce(new ErrorProcesoSeleccion("Cuenta inactiva o revocada"));
        expect((await concluirSeleccionVacanteAction(5)).error).toBe("Cuenta inactiva o revocada");
        expect(mocks.empresa).not.toHaveBeenCalled();
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
    });

    it.each([null, { ...vacante, empresaId: 99 }])("propiedad fresca impide conclusion de vacante ajena o ausente", async (fila) => {
        mocks.vacante.mockResolvedValue(fila);
        expect((await concluirSeleccionVacanteAction(5)).success).toBe(false);
        expect(mocks.vacante).toHaveBeenCalledWith({ where: { id: 5, empresaId: 19 } });
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
    });

    it("trabajo activo existente no se duplica ni resetea y causa queda en vacante", async () => {
        mocks.trabajoActivo.mockResolvedValue({ id: 80 });
        expect((await concluirSeleccionVacanteAction(5)).success).toBe(true);
        expect(mocks.trabajoActivo).toHaveBeenCalledWith({ where: {
            vacanteId: 5, estado: { in: ["PENDIENTE", "EN_PROCESO"] },
        }, select: { id: true } });
        expect(mocks.actualizarVacante.mock.calls[0][0].data.causaConclusion).toBe("CANCELADA_EMPRESA");
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.postulaciones).not.toHaveBeenCalled();
    });

    it("CAS fallido impide encolar y revalidar", async () => {
        mocks.actualizarVacante.mockResolvedValue({ count: 0 });
        expect((await concluirSeleccionVacanteAction(5)).error).toContain("cambió");
        expect(mocks.trabajoActivo).not.toHaveBeenCalled();
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.commit).not.toHaveBeenCalled();
        expect(mocks.abort).toHaveBeenCalledOnce();
        expect(mocks.revalidar).not.toHaveBeenCalled();
    });

    it("fallo de creacion de job aborta la misma transaccion sin success ni revalidacion", async () => {
        mocks.crearTrabajo.mockRejectedValue(new Error("Prisma SECRET"));
        expect(await concluirSeleccionVacanteAction(5)).toEqual({ success: false,
            error: "No se pudo completar la operación. Intenta de nuevo." });
        expect(mocks.actualizarVacante).toHaveBeenCalledOnce();
        expect(mocks.abort).toHaveBeenCalledOnce();
        expect(mocks.commit).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
        expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
    });

    it("cerrar recepcion no concluye seleccion ni crea trabajo", async () => {
        expect(await cerrarVacanteAction(5)).toEqual({ success: true,
            message: "Recepción de postulaciones cerrada. Puedes continuar evaluando candidatos." });
        expect(mocks.actualizarVacante.mock.calls[0][0].data).toEqual({ estatus: "CERRADA", cerrada_en: expect.any(Date) });
        expect(mocks.crearTrabajo).not.toHaveBeenCalled();
        expect(mocks.actualizarAsignaciones).not.toHaveBeenCalled();
        expect(mocks.actualizarPostulaciones).not.toHaveBeenCalled();
    });
});

describe("Phase2 admin", () => {
    it.each([
        { origen: "PENDIENTE", accion: () => rechazarEmpresa(19, "Motivo") },
        { origen: "PENDIENTE", accion: () => solicitarCorreccion(19, "Asunto", "Mensaje") },
        { origen: "APROBADA", accion: () => enviarCambioDesdeAprobada(19, "Mensaje") },
        { origen: "APROBADA", accion: () => suspenderEmpresa(19, "Motivo") },
    ] satisfies { origen: Empresa["estatus_verificacion"]; accion: () => Promise<{ success: boolean } | { error: string }> }[])(
        "mutaciones verifican ADMIN fresco sin OTP y usan CAS", async ({ origen, accion }) => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: origen });
        expect(await accion()).toEqual({ success: true });
        expect(mocks.actor).toHaveBeenCalledWith(expect.anything(), { usuarioId: 7, rol: "ADMIN", exigirVerificado: false });
        expect(mocks.actualizarEmpresa).toHaveBeenCalledWith({ where: { id: 19, updatedAt: fecha, estatus_verificacion: origen }, data: expect.anything() });
        expect(mocks.historial).toHaveBeenCalledTimes(1);
    });
    it("aprobacion y reactivacion releen restricciones existentes", async () => {
        expect(await aprobarEmpresa(19)).toEqual({ error: expect.stringContaining("revisión") });
        expect(await reactivarEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("rechazadas") });
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        expect(await aprobarEmpresa(19)).toEqual({ success: true });
    });
    it("CSF usa estado y fecha de subida como CAS sin columna inventada", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        mocks.documento.mockResolvedValue({ archivoBase64: "pdf", archivoSubidoAt: fecha, resultado: "PENDIENTE" });
        expect(await revisarConstanciaFiscal(19, true)).toEqual({ success: true });
        expect(mocks.documentos).toHaveBeenCalledWith({ where: { empresaId: 19, archivoSubidoAt: fecha, resultado: "PENDIENTE" },
            data: { archivoBase64: null, resultado: "VALIDADA", revisadaAt: expect.any(Date), revisadaPorId: 3 } });
    });
    it("suspension conserva terminal sin revocar ni borrar conclusion", async () => {
        mocks.vacante.mockResolvedValue({ ...vacante, estatus: "CERRADA", procesoConcluidoAt: fecha });
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
        expect(mocks.vacantes).toHaveBeenCalledWith({ where: { empresaId: 19 }, select: { id: true }, orderBy: { id: "asc" } });
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.ocupacion).not.toHaveBeenCalled();
    });
    it("conflicto empresa no escribe documentos/historial ni envia correo", async () => {
        mocks.actualizarEmpresa.mockResolvedValue({ count: 0 });
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("cambió") });
        expect(mocks.documentos).not.toHaveBeenCalled();
        expect(mocks.historial).not.toHaveBeenCalled();
        expect(mocks.email).not.toHaveBeenCalled();
    });
    it("perfil admin ausente impide suspension antes de bloquear empresa", async () => {
        mocks.actor.mockResolvedValue({ id: 7, rol: "ADMIN", estadoCuenta: "ACTIVA" as const, deletedAt: null, verifiedAt: null,
            empresa: null, estudiante: null, admin: null });
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("permisos") });
        expect(mocks.raw).not.toHaveBeenCalled();
        expect(mocks.actualizarEmpresa).not.toHaveBeenCalled();
    });
    it("CSF CAS fallido y DB desconocida retornan errores seguros", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        mocks.documento.mockResolvedValue({ archivoBase64: "pdf", archivoSubidoAt: fecha, resultado: "PENDIENTE" });
        mocks.documentos.mockResolvedValue({ count: 0 });
        expect(await revisarConstanciaFiscal(19, true)).toEqual({ error: expect.stringContaining("cambió") });
        mocks.documentos.mockRejectedValue(new Error("Prisma SECRET"));
        expect(await revisarConstanciaFiscal(19, true)).toEqual({ error: "No se pudo registrar la revisión de la constancia." });
    });
});

describe("Phase2 vencimiento lazy", () => {
    afterEach(() => {
        vi.useRealTimers();
    });
    it("RN-VAC-04 conserva la vacante hasta las 23:59 de su fecha límite y las terminales al releer", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-11-11T04:59:00.000Z")); // 10 nov, 23:59 en Chetumal
        for (const limite of ["2026-11-10T00:00:00.000Z", "2026-11-10T05:00:00.000Z"]) {
            mocks.vacante.mockResolvedValue({ ...vacante, fecha_limite: new Date(limite) });
            await sincronizarVacantesVencidas(19);
        }
        mocks.vacante.mockResolvedValue({ ...vacante, estatus: "CERRADA", fecha_limite: new Date(2000, 0, 1) });
        await sincronizarVacantesVencidas(19);
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
    });
    it("relee bajo lock y no vence fecha extendida", async () => {
        await sincronizarVacantesVencidas(19);
        expect(mocks.actualizarVacante).not.toHaveBeenCalled();
        expect(mocks.empresas).toHaveBeenCalledWith({ where: { id: 19 }, select: { id: true }, orderBy: { id: "asc" } });
    });
    it("RN-VAC-04 a las 00:00 de Chetumal vence con CAS y el corte de la tarea diaria", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-11-11T05:00:00.000Z")); // 11 nov, 00:00 en Chetumal
        mocks.vacante.mockResolvedValue({ ...vacante, fecha_limite: new Date("2026-11-10T05:00:00.000Z"), estatus: "PAUSADA" });
        await sincronizarVacantesVencidas();
        const cambio = mocks.actualizarVacante.mock.calls[0][0];
        expect(cambio.data).toEqual({ estatus: "VENCIDA" });
        expect(cambio.where).toEqual({ id: 5, empresaId: 19, updatedAt: fecha, estatus: "PAUSADA", procesoConcluidoAt: null,
            fecha_limite: { lt: new Date("2026-11-11T00:00:00.000Z") } });
        const filtro = mocks.vacantes.mock.calls[0][0].where?.fecha_limite;
        expect(filtro).toEqual({ lt: new Date("2026-11-11T00:00:00.000Z") });
    });
});
