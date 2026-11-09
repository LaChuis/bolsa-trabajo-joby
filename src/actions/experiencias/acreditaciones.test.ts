import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa } from "@prisma/client";

const mocks = vi.hoisted(() => ({
    usuario: vi.fn(),
    perfil: vi.fn(),
    postulaciones: vi.fn(),
    experiencias: vi.fn(),
    crearExperiencia: vi.fn(),
    actualizarExperiencia: vi.fn(),
    experiencia: vi.fn(),
    transaction: vi.fn(),
}));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.usuario }));
vi.mock("@/actions/comunidad/helpers", () => ({ obtenerOCrearPerfilComunidad: mocks.perfil }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        postulacion: { findMany: mocks.postulaciones },
        experienciaEstudiante: {
            findMany: mocks.experiencias, create: mocks.crearExperiencia,
            update: mocks.actualizarExperiencia, findUnique: mocks.experiencia,
        },
        $transaction: mocks.transaction,
    },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { obtenerEstadiasYPostulacionesAceptadasAction, otorgarInsigniaEmpresaAction } from "./acreditaciones";

const AHORA = new Date();

function empresaLeida(estadoCuenta: EstadoCuenta = EstadoCuenta.ACTIVA, estatus_verificacion: EstatusEmpresa = EstatusEmpresa.APROBADA) {
    return { id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png", estatus_verificacion, usuario: { estadoCuenta } };
}

function postulacionAceptada(empresa = empresaLeida()) {
    return {
        id: 12, estatus: "ACEPTADA", createdAt: AHORA, resueltaAt: AHORA,
        vacante: {
            id: 3, empresaId: 4, titulo: "Practicas", tipo_contrato: "ESTADIA", modalidad: "REMOTO",
            habilidades_req: ["Excel"], empresa,
        },
    };
}

function experienciaDe(empresa: ReturnType<typeof empresaLeida> | null) {
    return {
        id: 50, postulacionId: 12, estudianteId: 42, empresaId: 4, empresa, puestoFuncion: "Practicas",
        tipo: "ESTADIA_PRACTICAS", fechaInicio: AHORA, fechaFin: null, esActual: true,
        estatusConfirmacion: "SOLICITADA_EMPRESA", habilidades: [], competenciasAcreditadas: [],
        ratingEmpresa: null, comentarioEmpresa: null, recordatorioEnviadoAt: null, acreditadaAt: null,
        compartidaEnMuro: false, contadorRecordatorios: 0, version: 1,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.usuario.mockResolvedValue({ id: 9, estudiante: { id: 42 }, empresa: null });
    mocks.perfil.mockResolvedValue({ perfil: { id: 60 } });
    mocks.postulaciones.mockResolvedValue([postulacionAceptada()]);
    mocks.experiencias.mockResolvedValue([experienciaDe(empresaLeida())]);
});

describe("obtenerEstadiasYPostulacionesAceptadasAction (RN-GEN-05)", () => {
    it("RN-GEN-05 lee el estado de la cuenta y la aprobación de la empresa", async () => {
        await obtenerEstadiasYPostulacionesAceptadasAction();
        const empresaSelect = { select: expect.objectContaining({ estatus_verificacion: true, usuario: { select: { estadoCuenta: true } } }) };
        expect(mocks.postulaciones.mock.calls[0][0].include.vacante.include.empresa).toEqual(empresaSelect);
        expect(mocks.experiencias.mock.calls[0][0].include.empresa).toEqual(empresaSelect);
    });

    it("RN-GEN-05 muestra una empresa visible con su nombre y logo", async () => {
        const [estadia] = await obtenerEstadiasYPostulacionesAceptadasAction();
        expect(estadia.empresa).toEqual({
            id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png",
            estatus_verificacion: EstatusEmpresa.APROBADA, disponible: true,
        });
    });

    it.each([
        { caso: "desactivada", empresa: empresaLeida("DESACTIVADA") },
        { caso: "con baja solicitada", empresa: empresaLeida("BAJA_SOLICITADA") },
        { caso: "suspendida", empresa: empresaLeida("ACTIVA", EstatusEmpresa.SUSPENDIDA) },
    ])("RN-GEN-05 una empresa $caso aparece como Usuario no disponible, sin logo, y se conserva la estadía", async ({ empresa }) => {
        mocks.experiencias.mockResolvedValue([experienciaDe(empresa)]);
        const [estadia] = await obtenerEstadiasYPostulacionesAceptadasAction();
        expect(estadia).toMatchObject({ id: 50, puestoFuncion: "Practicas", estatusConfirmacion: "SOLICITADA_EMPRESA" });
        expect(estadia.empresa).toMatchObject({ id: 4, nombre_comercial: "Usuario no disponible", logo_url: null, disponible: false });
    });

    it("DEC-065 RN-POS-08 abrir Mi Perfil no crea una experiencia por la postulación seleccionada", async () => {
        mocks.experiencias.mockResolvedValue([]);
        expect(await obtenerEstadiasYPostulacionesAceptadasAction()).toEqual([]);
        expect(mocks.crearExperiencia).not.toHaveBeenCalled();
        // Solo lee: tampoco crea un perfil de comunidad
        expect(mocks.perfil).not.toHaveBeenCalled();
    });

    it.each([
        { caso: "3 recordatorios", cambios: { contadorRecordatorios: 3 } },
        { caso: "45 días después de terminar", cambios: { fechaFin: new Date(AHORA.getTime() - 46 * 24 * 60 * 60 * 1000), esActual: false } },
    ])("DEC-065 HZ-59 tras $caso la experiencia no se acredita sola", async ({ cambios }) => {
        mocks.experiencias.mockResolvedValue([{ ...experienciaDe(empresaLeida()), ...cambios }]);
        const [estadia] = await obtenerEstadiasYPostulacionesAceptadasAction();
        expect(estadia.estatusConfirmacion).toBe("SOLICITADA_EMPRESA");
        expect(estadia.esConfirmada).toBe(false);
        expect(mocks.actualizarExperiencia).not.toHaveBeenCalled();
    });
});

describe("otorgarInsigniaEmpresaAction (RN-GEN-05)", () => {
    function experienciaParaEmpresa(estadoCuenta: EstadoCuenta) {
        return {
            ...experienciaDe(null), empresaId: 1,
            estudiante: { nombre: "Diego", apellidoPaterno: "Perez", usuario: { id: 9, correo: "d@example.test", estadoCuenta } },
        };
    }

    beforeEach(() => {
        mocks.usuario.mockResolvedValue({ id: 7, estudiante: null, empresa: { id: 1, nombre_comercial: "Empresa", estatus_verificacion: "APROBADA" } });
        mocks.perfil.mockResolvedValue({ perfil: { id: 61 } });
        mocks.transaction.mockResolvedValue(undefined);
    });

    it("RN-GEN-05 no dice a la empresa el nombre de un estudiante que ya no se muestra", async () => {
        mocks.experiencia.mockResolvedValue(experienciaParaEmpresa("DESACTIVADA"));
        const resultado = await otorgarInsigniaEmpresaAction({ experienciaId: 50, competencias: ["Excel"] });
        expect(resultado).toEqual({ success: true, mensaje: "Insignia oficial otorgada con éxito a Usuario no disponible." });
    });

    it("RN-GEN-05 conserva el nombre de un estudiante activo", async () => {
        mocks.experiencia.mockResolvedValue(experienciaParaEmpresa("ACTIVA"));
        const resultado = await otorgarInsigniaEmpresaAction({ experienciaId: 50, competencias: ["Excel"] });
        expect(resultado).toEqual({ success: true, mensaje: "Insignia oficial otorgada con éxito a Diego Perez." });
    });
});
