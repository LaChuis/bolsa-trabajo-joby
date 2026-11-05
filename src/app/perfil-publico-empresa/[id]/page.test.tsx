import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa, RolUsuario } from "@prisma/client";
import { ESTUDIANTE_VISIBLE, PERFIL_VISIBLE } from "@/lib/cuentas/visibilidad";
import { encodeId } from "@/lib/hash";

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    findEmpresa: vi.fn(),
    findUsuario: vi.fn(),
    findPerfil: vi.fn(),
    crearPerfil: vi.fn(),
    contarSeguimientos: vi.fn(),
    findSeguimiento: vi.fn(),
    findPublicaciones: vi.fn(),
    findExperiencias: vi.fn(),
    findExperiencia: vi.fn(),
    findVacante: vi.fn(),
    testimonios: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        empresa: { findUnique: mocks.findEmpresa },
        user: { findUnique: mocks.findUsuario },
        perfilComunidad: { findUnique: mocks.findPerfil, create: mocks.crearPerfil },
        seguimiento: { count: mocks.contarSeguimientos, findUnique: mocks.findSeguimiento },
        publicacion: { findMany: mocks.findPublicaciones },
        experienciaEstudiante: { findMany: mocks.findExperiencias, findFirst: mocks.findExperiencia },
        vacante: { findUnique: mocks.findVacante, findFirst: mocks.findVacante },
    },
}));
vi.mock("next/navigation", () => ({
    notFound: (): never => { throw new Error("NOT_FOUND"); },
    redirect: (ruta: string): never => { throw new Error(`REDIRECT:${ruta}`); },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost:3000" }) }));
vi.mock("@/lib/intentPostulacion", () => ({ leerIntencionPostular: async () => null }));
vi.mock("@/actions/empresas/testimonios", () => ({ obtenerTestimoniosEmpresaAction: mocks.testimonios }));
vi.mock("@/components/ShareButton", () => ({ default: () => null }));
vi.mock("@/components/PostularButton", () => ({ default: () => null }));
vi.mock("@/components/GallerySection", () => ({ default: () => null }));
vi.mock("@/components/comunidad/BotonSeguirEmpresa", () => ({ default: () => null }));
vi.mock("@/components/comunidad/ModalReportar", () => ({ default: () => null }));
vi.mock("@/components/comunidad/PublicacionCard", () => ({ default: () => null }));
vi.mock("@/components/empresa/SeccionTestimoniosEmpresa", () => ({ default: () => null }));

import EmpresaPublicPage, { generateMetadata } from "./page";

const EMPRESA_ID = 4;
const USUARIO_EMPRESA_ID = 9;
const PERFIL_EMPRESA_ID = 21;

function empresaFixture(estatus_verificacion: EstatusEmpresa, estadoCuenta: EstadoCuenta) {
    return {
        id: EMPRESA_ID,
        usuarioId: USUARIO_EMPRESA_ID,
        nombre_comercial: "Empresa Uno",
        descripcion: "Descripción",
        logo_url: null,
        banner_url: null,
        sitio_web: null,
        municipio: null,
        estado: null,
        enlaces: {},
        fotos_empresa: [],
        estatus_verificacion,
        usuario: { estadoCuenta },
        vacantes: [],
    };
}

function abrirPerfil() {
    return EmpresaPublicPage({
        params: Promise.resolve({ id: encodeId(EMPRESA_ID) }),
        searchParams: Promise.resolve({}),
    });
}

describe("/perfil-publico-empresa/[id]", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getSession.mockResolvedValue(null);
        mocks.findUsuario.mockResolvedValue({ id: USUARIO_EMPRESA_ID, rol: RolUsuario.EMPRESA, estudiante: null, empresa: null });
        mocks.findPerfil.mockResolvedValue({ id: PERFIL_EMPRESA_ID });
        mocks.contarSeguimientos.mockResolvedValue(0);
        mocks.findPublicaciones.mockResolvedValue([]);
        mocks.findExperiencias.mockResolvedValue([]);
        mocks.findVacante.mockResolvedValue(null);
        mocks.testimonios.mockResolvedValue({ success: true, testimonios: [], estadisticas: null });
    });

    it("RN-GEN-05: lee el estado de la cuenta y la verificación de la empresa", async () => {
        mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.APROBADA, EstadoCuenta.ACTIVA));

        await abrirPerfil();

        const { select } = mocks.findEmpresa.mock.calls[0][0];
        expect(select).toMatchObject({
            usuarioId: true,
            estatus_verificacion: true,
            usuario: { select: { estadoCuenta: true } },
        });
    });

    it.each([
        ["con la cuenta desactivada", EstatusEmpresa.APROBADA, EstadoCuenta.DESACTIVADA],
        ["con la baja solicitada", EstatusEmpresa.APROBADA, EstadoCuenta.BAJA_SOLICITADA],
        ["sin aprobar", EstatusEmpresa.PENDIENTE, EstadoCuenta.ACTIVA],
        ["rechazada", EstatusEmpresa.RECHAZADA, EstadoCuenta.ACTIVA],
    ])("RN-GEN-05: una empresa %s no se encuentra", async (_caso, estatus, estadoCuenta) => {
        mocks.findEmpresa.mockResolvedValue(empresaFixture(estatus, estadoCuenta));

        await expect(abrirPerfil()).rejects.toThrow("NOT_FOUND");
        expect(mocks.findVacante).not.toHaveBeenCalled(); // no la confunde con el id de una vacante
        expect(mocks.crearPerfil).not.toHaveBeenCalled();
        expect(mocks.findPublicaciones).not.toHaveBeenCalled();
        expect(mocks.testimonios).not.toHaveBeenCalled();
    });

    it("RN-GEN-05: su dueño sí ve el perfil de su empresa aunque no esté aprobada", async () => {
        mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.PENDIENTE, EstadoCuenta.ACTIVA));
        mocks.getSession.mockResolvedValue({ userId: USUARIO_EMPRESA_ID });

        await expect(abrirPerfil()).resolves.toBeTruthy();
    });

    it("RN-GEN-05: seguidores y experiencias compartidas solo cuentan cuentas que se pueden mostrar", async () => {
        mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.APROBADA, EstadoCuenta.ACTIVA));

        await abrirPerfil();

        expect(mocks.contarSeguimientos).toHaveBeenCalledWith({
            where: { seguidoPerfilId: PERFIL_EMPRESA_ID, seguidor: PERFIL_VISIBLE },
        });
        const { where } = mocks.findExperiencias.mock.calls[0][0];
        expect(where).toMatchObject({ empresaId: EMPRESA_ID, compartidaEnMuro: true, estudiante: ESTUDIANTE_VISIBLE });
        expect(mocks.testimonios).toHaveBeenCalledWith(EMPRESA_ID);
    });

    describe("generateMetadata", () => {
        const pedirMetadata = () => generateMetadata({
            params: Promise.resolve({ id: encodeId(EMPRESA_ID) }),
            searchParams: Promise.resolve({}),
        });

        it("RN-GEN-05: no da el nombre de una empresa que no se muestra", async () => {
            mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.APROBADA, EstadoCuenta.DESACTIVADA));

            await expect(pedirMetadata()).resolves.toEqual({ title: "Empresa no encontrada" });
        });

        it("RN-GEN-05: da el nombre de una empresa visible o a su dueño", async () => {
            mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.APROBADA, EstadoCuenta.ACTIVA));
            await expect(pedirMetadata()).resolves.toMatchObject({ title: "Empresa Uno | Perfil Corporativo" });

            mocks.findEmpresa.mockResolvedValue(empresaFixture(EstatusEmpresa.PENDIENTE, EstadoCuenta.ACTIVA));
            mocks.getSession.mockResolvedValue({ userId: USUARIO_EMPRESA_ID });
            await expect(pedirMetadata()).resolves.toMatchObject({ title: "Empresa Uno | Perfil Corporativo" });
        });
    });
});
