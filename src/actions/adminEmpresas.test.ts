import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, EstatusEmpresa, type Empresa, type Vacante } from "@prisma/client";
import type { bloquearCuentaActor } from "@/lib/postulaciones/transaccion";
import type { getSession } from "@/lib/session";
import type { sendEmail } from "@/lib/mail";
import type { revalidatePath } from "next/cache";

type CuentaLeida = Awaited<ReturnType<typeof bloquearCuentaActor>> & { correo: string };
type EmpresaLeida = Pick<Empresa, "id" | "usuarioId" | "updatedAt" | "estatus_verificacion" |
    "rfc" | "razon_social" | "estado" | "municipio" | "contactoAutorizado"> & {
    constanciaFiscal: { resultado: "PENDIENTE" | "VALIDADA" };
};
type VacanteLeida = Pick<Vacante, "id" | "empresaId" | "updatedAt" | "estatus" | "procesoConcluidoAt" | "cerrada_en" | "causaConclusion">;
type TxPrueba = {
    $queryRaw: (sql: TemplateStringsArray, ...valores: unknown[]) => Promise<unknown>;
    user: { findUnique: (args: Prisma.UserFindUniqueArgs) => Promise<CuentaLeida | null> };
    empresa: {
        findUnique: (args: Prisma.EmpresaFindUniqueArgs) => Promise<EmpresaLeida | null>;
        updateMany: (args: Prisma.EmpresaUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    documentoVerificacionEmpresa: {
        findUnique: (args: Prisma.DocumentoVerificacionEmpresaFindUniqueArgs) => Promise<{
            archivoBase64: string; archivoSubidoAt: Date; resultado: "PENDIENTE" | "VALIDADA";
        } | null>;
        updateMany: (args: Prisma.DocumentoVerificacionEmpresaUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    vacante: {
        findMany: (args: Prisma.VacanteFindManyArgs) => Promise<{ id: number }[]>;
        findUnique: (args: Prisma.VacanteFindUniqueArgs) => Promise<VacanteLeida | null>;
        updateMany: (args: Prisma.VacanteUpdateManyArgs) => Promise<Prisma.BatchPayload>;
    };
    historialComunicacion: { create: (args: Prisma.HistorialComunicacionCreateArgs) => Promise<void> };
    outboxEvento: { create: (args: Prisma.OutboxEventoCreateArgs) => Promise<void> };
    asignacionPlaza: { updateMany: (args: Prisma.AsignacionPlazaUpdateManyArgs) => Promise<Prisma.BatchPayload> };
    postulacion: { updateMany: (args: Prisma.PostulacionUpdateManyArgs) => Promise<Prisma.BatchPayload> };
    postulacionEvento: { create: (args: Prisma.PostulacionEventoCreateArgs) => Promise<void> };
    trabajoCierre: { create: (args: Prisma.TrabajoCierreCreateArgs) => Promise<void> };
    bitacoraAdmin: { create: (args: Prisma.BitacoraAdminCreateArgs) => Promise<void> };
};
type TransaccionPrueba = (callback: (tx: TxPrueba) => Promise<unknown>, opciones?: {
    isolationLevel?: Prisma.TransactionIsolationLevel; maxWait?: number; timeout?: number;
}) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
    session: vi.fn<typeof getSession>(),
    transaccion: vi.fn<TransaccionPrueba>(),
    raw: vi.fn<TxPrueba["$queryRaw"]>(),
    usuario: vi.fn<TxPrueba["user"]["findUnique"]>(),
    empresa: vi.fn<TxPrueba["empresa"]["findUnique"]>(),
    estado: vi.fn<TxPrueba["empresa"]["updateMany"]>(),
    documento: vi.fn<TxPrueba["documentoVerificacionEmpresa"]["findUnique"]>(),
    documentos: vi.fn<TxPrueba["documentoVerificacionEmpresa"]["updateMany"]>(),
    vacantes: vi.fn<TxPrueba["vacante"]["findMany"]>(),
    vacante: vi.fn<TxPrueba["vacante"]["findUnique"]>(),
    estadoVacante: vi.fn<TxPrueba["vacante"]["updateMany"]>(),
    asignaciones: vi.fn<TxPrueba["asignacionPlaza"]["updateMany"]>(),
    postulaciones: vi.fn<TxPrueba["postulacion"]["updateMany"]>(),
    eventos: vi.fn<TxPrueba["postulacionEvento"]["create"]>(),
    trabajos: vi.fn<TxPrueba["trabajoCierre"]["create"]>(),
    historial: vi.fn<TxPrueba["historialComunicacion"]["create"]>(),
    outbox: vi.fn<TxPrueba["outboxEvento"]["create"]>(),
    bitacora: vi.fn<TxPrueba["bitacoraAdmin"]["create"]>(),
    commit: vi.fn<(escrituras: string[]) => void>(),
    abort: vi.fn<(escrituras: string[]) => void>(),
    email: vi.fn<typeof sendEmail>(),
    revalidar: vi.fn<typeof revalidatePath>(),
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaccion } }));
vi.mock("@/lib/mail", () => ({ sendEmail: mocks.email }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidar }));

import * as permisos from "@/lib/permisosAdmin";
import { aprobarEmpresa, rechazarEmpresa, solicitarCorreccion, enviarCambioDesdeAprobada,
    suspenderEmpresa, reactivarEmpresa, revisarConstanciaFiscal } from "./adminEmpresas";

const fecha = new Date(2026, 5, 15, 12);
const cuenta: CuentaLeida = { id: 7, rol: "ADMIN", estadoCuenta: "ACTIVA" as const, deletedAt: null, verifiedAt: null,
    empresa: null, estudiante: null, admin: { id: 3, esSuperAdmin: false }, correo: "empresa@example.test" };
const empresa: EmpresaLeida = { id: 19, usuarioId: 41, updatedAt: fecha, estatus_verificacion: "APROBADA",
    rfc: "AAA010101AAA", razon_social: "Empresa", estado: "Quintana Roo", municipio: "Chetumal",
    contactoAutorizado: true, constanciaFiscal: { resultado: "VALIDADA" } };
const vacante: VacanteLeida = { id: 5, empresaId: 19, updatedAt: fecha, estatus: "ABIERTA", procesoConcluidoAt: null,
    cerrada_en: null, causaConclusion: null };
const enlaceLogin = `${process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"))}/login`;
let escrituras: string[];

beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    escrituras = [];
    mocks.session.mockResolvedValue({ userId: 7 });
    mocks.usuario.mockResolvedValue(cuenta);
    mocks.empresa.mockResolvedValue(empresa);
    mocks.vacantes.mockResolvedValue([{ id: 5 }, { id: 9 }]);
    mocks.vacante.mockImplementation(async (args) => ({ ...vacante, id: args.where.id ?? 5 }));
    mocks.documento.mockResolvedValue({ archivoBase64: "pdf", archivoSubidoAt: fecha, resultado: "PENDIENTE" });
    mocks.estado.mockImplementation(async () => { escrituras.push("empresa"); return { count: 1 }; });
    mocks.documentos.mockImplementation(async () => { escrituras.push("documentos"); return { count: 1 }; });
    mocks.estadoVacante.mockImplementation(async () => { escrituras.push("vacante"); return { count: 1 }; });
    mocks.historial.mockImplementation(async () => { escrituras.push("historial"); });
    mocks.outbox.mockImplementation(async () => { escrituras.push("outbox"); });
    mocks.bitacora.mockImplementation(async () => { escrituras.push("bitacora"); });
    const tx: TxPrueba = {
        $queryRaw: mocks.raw,
        user: { findUnique: mocks.usuario },
        empresa: { findUnique: mocks.empresa, updateMany: mocks.estado },
        documentoVerificacionEmpresa: { findUnique: mocks.documento, updateMany: mocks.documentos },
        vacante: { findMany: mocks.vacantes, findUnique: mocks.vacante, updateMany: mocks.estadoVacante },
        historialComunicacion: { create: mocks.historial },
        outboxEvento: { create: mocks.outbox },
        asignacionPlaza: { updateMany: mocks.asignaciones },
        postulacion: { updateMany: mocks.postulaciones },
        postulacionEvento: { create: mocks.eventos },
        trabajoCierre: { create: mocks.trabajos },
        bitacoraAdmin: { create: mocks.bitacora },
    };
    mocks.transaccion.mockImplementation(async (callback) => {
        escrituras = [];
        try {
            const resultado = await callback(tx);
            mocks.commit([...escrituras]);
            return resultado;
        } catch (error) {
            mocks.abort([...escrituras]);
            throw error;
        }
    });
});

const decisiones = [
    { nombre: "aprobar", estado: "PENDIENTE", accion: () => aprobarEmpresa(19), asunto: "¡Felicidades! Cuenta Aprobada en Joby",
        titulo: "¡Tu empresa ha sido verificada!", tipoColor: "SUCCESS",
        mensaje: "Nos complace informarte que tu perfil ha sido aprobado por la administración. Ya puedes comenzar a publicar vacantes y conectar con el talento de la UT Chetumal.", historial: false },
    { nombre: "rechazar", estado: "PENDIENTE", accion: () => rechazarEmpresa(19, "Motivo"), asunto: "Actualización sobre tu cuenta - Joby",
        titulo: "Cuenta no aprobada", tipoColor: "DANGER",
        mensaje: 'Lamentamos informarte que tu solicitud de registro ha sido rechazada por el siguiente motivo:\n\n"Motivo"\n\nSi consideras que esto es un error, por favor contacta a soporte técnico.', historial: true },
    { nombre: "corregir", estado: "APROBADA", accion: () => solicitarCorreccion(19, "Asunto", "Mensaje"), asunto: "Acción Requerida: Asunto",
        titulo: "Se requieren correcciones en tu perfil", tipoColor: "WARNING",
        mensaje: 'El administrador ha revisado tu perfil y solicita realizar los siguientes cambios para poder aprobar tu cuenta:\n\n"Mensaje"\n\nPor favor, ingresa a tu panel para realizar las correcciones solicitadas.', historial: true },
    { nombre: "corregir aprobada", estado: "APROBADA", accion: () => enviarCambioDesdeAprobada(19, "Mensaje"), asunto: "Acción Requerida: Cambios en tu cuenta",
        titulo: "Necesitamos que actualices tu información", tipoColor: "WARNING",
        mensaje: 'Tu cuenta verificada debe pasar nuevamente por revisión. Por favor realiza los ajustes solicitados y vuelve a adjuntar la Constancia de Situación Fiscal.\n\n"Mensaje"', historial: true },
    { nombre: "suspender", estado: "APROBADA", accion: () => suspenderEmpresa(19, "Motivo"), asunto: "AVISO IMPORTANTE: Cuenta Suspendida",
        titulo: "Tu cuenta ha sido suspendida", tipoColor: "DANGER",
        mensaje: 'Te informamos que tu cuenta y todas tus vacantes activas han sido suspendidas por el siguiente motivo:\n\n"Motivo"\n\nEsta acción es inmediata. Si deseas apelar esta decisión, por favor comunícate con la coordinación de vinculación de la UTCH.', historial: true },
    { nombre: "reactivar", estado: "SUSPENDIDA", accion: () => reactivarEmpresa(19, "Motivo"), asunto: "Has sido reactivada en Joby",
        titulo: "Volvamos a revisar tu empresa", tipoColor: "INFO",
        mensaje: 'Motivo\n\nTu expediente pasó otra vez a revisión. Vuelve a adjuntar tu Constancia de Situación Fiscal cuando esté lista.', historial: true },
] satisfies { nombre: string; estado: EstatusEmpresa; accion: () => Promise<{ success: boolean } | { error: string }>;
    asunto: string; titulo: string; tipoColor: string; mensaje: string; historial: boolean }[];

describe("notificaciones administrativas durables", () => {
    it.each(decisiones)("$nombre confirma estado/historial/outbox juntos sin enviar correo", async (decision) => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: decision.estado });
        expect(await decision.accion()).toEqual({ success: true });
        expect(mocks.transaccion).toHaveBeenCalledTimes(1);
        expect(mocks.outbox).toHaveBeenCalledTimes(1);
        expect(mocks.outbox).toHaveBeenCalledWith({ data: {
            tipo: "ESTATUS_EMPRESA", postulacionId: null, destinatarioEmail: cuenta.correo,
            asunto: decision.asunto, titulo: decision.titulo, mensaje: decision.mensaje, tipoColor: decision.tipoColor,
            enlaceTexto: "Ir a mi Panel", enlace: enlaceLogin,
            claveDeduplicacion: expect.stringMatching(/^estatus-empresa:19:[0-9a-f-]{36}$/),
            estado: "PENDIENTE", notBefore: expect.any(Date),
        } });
        expect(mocks.usuario).toHaveBeenLastCalledWith({ where: { id: 41 }, select: { correo: true } });
        expect(mocks.historial).toHaveBeenCalledTimes(decision.historial ? 1 : 0);
        expect(mocks.commit.mock.calls[0][0].at(-1)).toBe("outbox");
        expect(mocks.revalidar.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.commit.mock.invocationCallOrder[0]);
        expect(mocks.email).not.toHaveBeenCalled();
    });

    it("suspension bloquea actor/empresa/vacantes ordenadas y conserva CAS/conclusion", async () => {
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
        expect(mocks.raw.mock.calls.map(([sql, ...valores]) => ({ sql: sql.join("?"), valores }))).toEqual([
            { sql: 'SELECT id FROM "User" WHERE id = ? FOR SHARE', valores: [7] },
            { sql: 'SELECT id FROM "Empresa" WHERE id = ? FOR UPDATE', valores: [19] },
            { sql: 'SELECT id FROM "Vacante" WHERE id = ? AND "empresaId" = ? FOR UPDATE', valores: [5, 19] },
            { sql: 'SELECT id FROM "Vacante" WHERE id = ? AND "empresaId" = ? FOR UPDATE', valores: [9, 19] },
        ]);
        expect(mocks.vacantes).toHaveBeenCalledWith({ where: { empresaId: 19 }, select: { id: true }, orderBy: { id: "asc" } });
        expect(mocks.estado).toHaveBeenCalledWith({ where: { id: 19, updatedAt: fecha, estatus_verificacion: "APROBADA" },
            data: { estatus_verificacion: "SUSPENDIDA", motivo_rechazo: "Motivo" } });
        expect(mocks.estadoVacante).toHaveBeenNthCalledWith(1, { where: { id: 5, empresaId: 19, updatedAt: fecha,
            estatus: "ABIERTA", procesoConcluidoAt: null }, data: { estatus: "PAUSADA" } });
        expect(mocks.commit).toHaveBeenCalledWith(["empresa", "documentos", "vacante", "vacante", "historial", "outbox"]);
    });

    it.each(decisiones)("$nombre aborta si falla outbox y no responde success", async (decision) => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: decision.estado });
        mocks.outbox.mockRejectedValue(new Error("Prisma SECRET"));
        expect(await decision.accion()).toEqual({ error: expect.not.stringContaining("SECRET") });
        expect(mocks.abort).toHaveBeenCalledTimes(1);
        expect(mocks.commit).not.toHaveBeenCalled();
        expect(mocks.revalidar).not.toHaveBeenCalled();
        expect(mocks.email).not.toHaveBeenCalled();
        if (decision.nombre === "suspender") {
            expect(mocks.abort).toHaveBeenCalledWith(["empresa", "documentos", "vacante", "vacante", "historial"]);
        }
    });

    it("reintento de aborto recuperable descarta la clave anterior y confirma una sola cola", async () => {
        mocks.outbox.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("abort", { code: "P2034", clientVersion: "6" }));
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
        expect(mocks.abort).toHaveBeenCalledTimes(1);
        expect(mocks.commit).toHaveBeenCalledTimes(1);
        const claves = mocks.outbox.mock.calls.map(([args]) => args.data.claveDeduplicacion);
        expect(claves).toHaveLength(2);
        expect(claves[0]).not.toBe(claves[1]);
        expect(mocks.commit.mock.calls[0][0].filter((escritura) => escritura === "outbox")).toHaveLength(1);
    });

    it("destinatario ausente aborta en lugar de confirmar sin cola", async () => {
        mocks.usuario.mockImplementation(async (args) => args.where.id === 7 ? cuenta : null);
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("correo") });
        expect(mocks.abort).toHaveBeenCalledTimes(1);
        expect(mocks.commit).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });
});

describe("autorizacion y politicas existentes", () => {
    it.each([
        { destino: "RECHAZADA", origenes: ["PENDIENTE"], accion: () => rechazarEmpresa(19, "Motivo") },
        { destino: "REQUIERE_CAMBIOS", origenes: ["PENDIENTE", "APROBADA"], accion: () => solicitarCorreccion(19, "Asunto", "Mensaje") },
        { destino: "SUSPENDIDA", origenes: ["APROBADA"], accion: () => suspenderEmpresa(19, "Motivo") },
        { destino: "PENDIENTE", origenes: ["RECHAZADA", "SUSPENDIDA"], accion: () => reactivarEmpresa(19, "Motivo") },
    ].flatMap((decision) => Object.values(EstatusEmpresa)
        .filter((origen) => !decision.origenes.includes(origen))
        .map((origen) => ({ ...decision, origen }))))(
        "matriz ADMIN rechaza $origen -> $destino sin efectos incluso destino duplicado", async (decision) => {
            mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: decision.origen });
            expect(await decision.accion()).toEqual({ error: expect.any(String) });
            expect(mocks.abort).toHaveBeenCalledWith([]);
            expect(mocks.estado).not.toHaveBeenCalled();
            expect(mocks.documentos).not.toHaveBeenCalled();
            expect(mocks.estadoVacante).not.toHaveBeenCalled();
            expect(mocks.vacantes).not.toHaveBeenCalled();
            expect(mocks.historial).not.toHaveBeenCalled();
            expect(mocks.outbox).not.toHaveBeenCalled();
            expect(mocks.email).not.toHaveBeenCalled();
            expect(mocks.commit).not.toHaveBeenCalled();
            expect(mocks.revalidar).not.toHaveBeenCalled();
        });

    it.each([aprobarEmpresa, (id: number) => enviarCambioDesdeAprobada(id, "Mensaje")])(
        "decision ya aplicada no duplica efectos administrativos", async (accion) => {
            mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion:
                accion === aprobarEmpresa ? "APROBADA" : "REQUIERE_CAMBIOS" });
            expect(await accion(19)).toEqual({ error: expect.any(String) });
            expect(mocks.abort).toHaveBeenCalledWith([]);
            expect(mocks.estado).not.toHaveBeenCalled();
            expect(mocks.documentos).not.toHaveBeenCalled();
            expect(mocks.historial).not.toHaveBeenCalled();
            expect(mocks.outbox).not.toHaveBeenCalled();
            expect(mocks.revalidar).not.toHaveBeenCalled();
        });

    it("correccion generica desde APROBADA invalida CSF VALIDADA y toda metadata", async () => {
        mocks.documento.mockResolvedValue({ archivoBase64: "pdf", archivoSubidoAt: fecha, resultado: "VALIDADA" });
        expect(await solicitarCorreccion(19, "Asunto", "Mensaje")).toEqual({ success: true });
        expect(mocks.documentos).toHaveBeenCalledWith({ where: { empresaId: 19 }, data: {
            resultado: "PENDIENTE", archivoBase64: null, archivoSubidoAt: null, revisadaAt: null, revisadaPorId: null,
        } });
        expect(mocks.commit).toHaveBeenCalledWith(["empresa", "documentos", "historial", "outbox"]);
    });

    it("correccion desde PENDIENTE conserva dictamen VALIDADA y solo limpia documentos pendientes", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        mocks.documento.mockResolvedValue({ archivoBase64: "pdf", archivoSubidoAt: fecha, resultado: "VALIDADA" });
        expect(await solicitarCorreccion(19, "Asunto", "Mensaje")).toEqual({ success: true });
        expect(mocks.documentos).toHaveBeenCalledWith({ where: { empresaId: 19, resultado: "PENDIENTE" }, data: {
            archivoBase64: null, archivoSubidoAt: null, revisadaAt: null, revisadaPorId: null,
        } });
    });

    it.each(["ABIERTA", "PAUSADA", "VENCIDA", "CERRADA"] satisfies Vacante["estatus"][])(
        "suspension de %s solo pausa intake sin tocar reservas confirmadas ni historial", async (estatus) => {
            mocks.vacante.mockImplementation(async (args) => ({ ...vacante, id: args.where.id ?? 5, estatus,
                cerrada_en: estatus === "CERRADA" ? fecha : null }));
            expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
            expect(mocks.estadoVacante).toHaveBeenCalledTimes(estatus === "ABIERTA" ? 2 : 0);
            for (const [args] of mocks.estadoVacante.mock.calls) expect(args.data).toEqual({ estatus: "PAUSADA" });
            expect(mocks.asignaciones).not.toHaveBeenCalled();
            expect(mocks.postulaciones).not.toHaveBeenCalled();
            expect(mocks.eventos).not.toHaveBeenCalled();
            expect(mocks.trabajos).not.toHaveBeenCalled();
        });

    it.each(["ABIERTA", "PAUSADA", "VENCIDA", "CERRADA"] satisfies Vacante["estatus"][])(
        "suspension preserva proceso formal concluido incluso %s historica", async (estatus) => {
            mocks.vacante.mockResolvedValue({ ...vacante, estatus, procesoConcluidoAt: fecha,
                causaConclusion: "CUPO_CUBIERTO", cerrada_en: fecha });
            expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
            expect(mocks.estadoVacante).not.toHaveBeenCalled();
            expect(mocks.asignaciones).not.toHaveBeenCalled();
            expect(mocks.postulaciones).not.toHaveBeenCalled();
            expect(mocks.eventos).not.toHaveBeenCalled();
            expect(mocks.trabajos).not.toHaveBeenCalled();
        });

    it("reactivacion no reabre vacantes", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "SUSPENDIDA" });
        expect(await reactivarEmpresa(19, "Motivo")).toEqual({ success: true });
        expect(mocks.vacantes).not.toHaveBeenCalled();
        expect(mocks.estadoVacante).not.toHaveBeenCalled();
    });

    it("CAS de vacante abierta fallido aborta suspension antes de historial y outbox", async () => {
        mocks.estadoVacante.mockResolvedValue({ count: 0 });
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("cambió") });
        expect(mocks.commit).not.toHaveBeenCalled();
        expect(mocks.historial).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("admin regular fresco sin OTP conserva permiso", async () => {
        expect(cuenta.verifiedAt).toBeNull();
        expect(cuenta.admin?.esSuperAdmin).toBe(false);
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ success: true });
        expect(mocks.usuario).toHaveBeenNthCalledWith(1, { where: { id: 7 }, select: {
            id: true, rol: true, estadoCuenta: true, deletedAt: true, verifiedAt: true,
            empresa: { select: { id: true } }, estudiante: { select: { id: true } },
            admin: { select: { id: true, esSuperAdmin: true } },
        } });
    });

    it.each([
        { ...cuenta, rol: "EMPRESA" }, { ...cuenta, estadoCuenta: "DESACTIVADA" as const }, { ...cuenta, estadoCuenta: "BAJA_SOLICITADA" as const },
        { ...cuenta, admin: null },
    ] satisfies CuentaLeida[])("rechaza cuenta fresca sin autoridad", async (usuario) => {
        mocks.usuario.mockResolvedValue(usuario);
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.any(String) });
        expect(mocks.empresa).not.toHaveBeenCalled();
        expect(mocks.estado).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.commit).not.toHaveBeenCalled();
    });

    it("permiso administrativo se evalua dentro del callback antes de bloquear empresa", async () => {
        const permiso = vi.spyOn(permisos, "puedeAcceder").mockReturnValue(false);
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("permisos") });
        expect(permiso).toHaveBeenCalledWith({ rol: "ADMIN", esSuperAdmin: false }, "admin.empresas.suspender");
        expect(mocks.raw).toHaveBeenCalledTimes(1);
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("restricciones de origen siguen vigentes para aprobar/cambiar aprobada/reactivar", async () => {
        expect(await aprobarEmpresa(19)).toEqual({ error: expect.stringContaining("revisión") });
        expect(await reactivarEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("rechazadas") });
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        expect(await enviarCambioDesdeAprobada(19, "Mensaje")).toEqual({ error: expect.stringContaining("aprobada") });
        expect(mocks.estado).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("aprobacion exige CSF validada fresca", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE", constanciaFiscal: { resultado: "PENDIENTE" } });
        expect(await aprobarEmpresa(19)).toEqual({ error: expect.stringContaining("Constancia") });
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("CAS fallido aborta antes de historial/outbox", async () => {
        mocks.estado.mockResolvedValue({ count: 0 });
        expect(await suspenderEmpresa(19, "Motivo")).toEqual({ error: expect.stringContaining("cambió") });
        expect(mocks.historial).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.commit).not.toHaveBeenCalled();
    });

    it("CSF conserva validacion y no inventa una notificacion nueva", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        expect(await revisarConstanciaFiscal(19, true)).toEqual({ success: true });
        expect(mocks.documentos).toHaveBeenCalledWith({ where: { empresaId: 19, archivoSubidoAt: fecha, resultado: "PENDIENTE" },
            data: { archivoBase64: null, resultado: "VALIDADA", revisadaAt: expect.any(Date), revisadaPorId: 3 } });
        expect(mocks.outbox).not.toHaveBeenCalled();
        expect(mocks.commit).toHaveBeenCalledWith(["documentos", "bitacora"]);
    });

    it.each([[true, "VALIDADA"], [false, "CORRECCION_REQUERIDA"]] as const)(
        "RN-EMP-12 cada revisión de la CSF (coincide=%s) queda en la bitácora con su resultado (DEC-021)", async (coincide, resultado) => {
            mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
            expect(await revisarConstanciaFiscal(19, coincide)).toEqual({ success: true });
            expect(mocks.bitacora).toHaveBeenCalledExactlyOnceWith({
                data: { actorTipo: "ADMIN", adminId: 3, accion: "CSF_REVISADA", objetivoTipo: "EMPRESA", objetivoId: 19, despues: { resultado } },
            });
        },
    );

    it("RN-EMP-12 si la revisión no se guarda, tampoco queda en la bitácora", async () => {
        mocks.empresa.mockResolvedValue({ ...empresa, estatus_verificacion: "PENDIENTE" });
        mocks.documentos.mockResolvedValue({ count: 0 });
        expect(await revisarConstanciaFiscal(19, true)).toEqual({ error: "La constancia cambió. Recarga la página." });
        expect(mocks.bitacora).not.toHaveBeenCalled();
    });
});
