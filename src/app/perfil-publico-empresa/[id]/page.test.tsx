import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa, EstatusPostulacion, RolUsuario } from "@prisma/client";
import { ESTUDIANTE_VISIBLE, PERFIL_VISIBLE } from "@/lib/cuentas/visibilidad";
import { encodeId } from "@/lib/hash";
import { MOTIVO_CUENTA_DESACTIVADA } from "@/lib/reglasPostulacion";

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
    findPostulacion: vi.fn(),
    testimonios: vi.fn(),
    leerIntencion: vi.fn(),
    PostularButton: vi.fn(() => null),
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
        postulacion: { findUnique: mocks.findPostulacion },
    },
}));
vi.mock("next/navigation", () => ({
    notFound: (): never => { throw new Error("NOT_FOUND"); },
    redirect: (ruta: string): never => { throw new Error(`REDIRECT:${ruta}`); },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost:3000" }) }));
vi.mock("@/lib/intentPostulacion", () => ({
    leerIntencionPostular: mocks.leerIntencion,
    intencionEsDe: (intencion: { usuarioId?: number }, usuarioId: number) => !intencion.usuarioId || intencion.usuarioId === usuarioId,
}));
vi.mock("@/actions/empresas/testimonios", () => ({ obtenerTestimoniosEmpresaAction: mocks.testimonios }));
vi.mock("@/components/ShareButton", () => ({ default: () => null }));
vi.mock("@/components/PostularButton", () => ({ default: mocks.PostularButton }));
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

function abrirPerfil(vacante?: number) {
    return EmpresaPublicPage({
        params: Promise.resolve({ id: encodeId(EMPRESA_ID) }),
        searchParams: Promise.resolve(vacante ? { vacante: encodeId(vacante) } : {}),
    });
}

/** Si algún texto del árbol que devuelve la página contiene `texto`. */
function contieneTexto(nodo: ReactNode, texto: string): boolean {
    if (typeof nodo === "string") return nodo.includes(texto);
    if (Array.isArray(nodo)) return nodo.some((hijo) => contieneTexto(hijo, texto));
    if (!isValidElement<{ children?: ReactNode }>(nodo)) return false;
    return contieneTexto(nodo.props.children, texto);
}

/** Las props con las que la página pinta `PostularButton`, buscándolo en el árbol que devuelve. */
function propsDelBotonPostular(nodo: ReactNode): Record<string, unknown> | null {
    if (Array.isArray(nodo)) {
        for (const hijo of nodo) {
            const encontrado = propsDelBotonPostular(hijo);
            if (encontrado) return encontrado;
        }
        return null;
    }
    if (!isValidElement<{ children?: ReactNode }>(nodo)) return null;
    if (nodo.type === mocks.PostularButton) return nodo.props as Record<string, unknown>;
    return propsDelBotonPostular(nodo.props.children);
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
        mocks.leerIntencion.mockResolvedValue(null);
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

    describe("botón de la vacante (RN-POS-03, RN-POS-04, HZ-66)", () => {
        const VACANTE_ID = 7;
        const ESTUDIANTE_ID = 30;
        const USUARIO_ESTUDIANTE_ID = 31;

        beforeEach(() => {
            mocks.findEmpresa.mockResolvedValue({
                ...empresaFixture(EstatusEmpresa.APROBADA, EstadoCuenta.ACTIVA),
                vacantes: [{
                    id: VACANTE_ID, titulo: "Prácticas", descripcion: "Descripción", tipo_contrato: "ESTADIA",
                    modalidad: "PRESENCIAL", municipio: null, sueldo_min: null, sueldo_max: null, horario: null,
                    estatus: "ABIERTA", fecha_limite: null, createdAt: new Date("2026-11-01T12:00:00.000Z"),
                }],
            });
            mocks.getSession.mockResolvedValue({ userId: USUARIO_ESTUDIANTE_ID });
            mocks.findUsuario.mockResolvedValue({
                id: USUARIO_ESTUDIANTE_ID,
                rol: RolUsuario.ESTUDIANTE,
                estudiante: {
                    id: ESTUDIANTE_ID, cvArchivoId: 55, estado: "Quintana Roo", municipio: "Othón P. Blanco",
                    bio: "Estudiante", habilidades: ["React"], foto_perfil_url: null,
                },
            });
        });

        it("HZ-66 lee el estado, el motivo y la gracia de la postulación de ese estudiante en esa vacante", async () => {
            mocks.findPostulacion.mockResolvedValue(null);

            await abrirPerfil(VACANTE_ID);

            expect(mocks.findPostulacion).toHaveBeenCalledWith({
                where: { estudianteId_vacanteId: { estudianteId: ESTUDIANTE_ID, vacanteId: VACANTE_ID } },
                select: { estatus: true, motivoResolucion: true, editableHasta: true },
            });
        });

        const gracia = (minutos: number) => new Date(Date.now() + minutos * 60_000);
        it.each([
            { caso: "sin postulación", postulacion: null, estado: "PUEDE_POSTULAR" },
            { caso: "cancelada con la cuenta", postulacion: { estatus: EstatusPostulacion.CANCELADA, motivoResolucion: MOTIVO_CUENTA_DESACTIVADA, editableHasta: gracia(1) }, estado: "CANCELADA_CON_LA_CUENTA" },
            { caso: "cancelada por el estudiante y fuera de la gracia", postulacion: { estatus: EstatusPostulacion.CANCELADA, motivoResolucion: null, editableHasta: gracia(-1) }, estado: "CANCELADA" },
            { caso: "cancelada por el estudiante dentro de la gracia", postulacion: { estatus: EstatusPostulacion.CANCELADA, motivoResolucion: null, editableHasta: gracia(1) }, estado: "PUEDE_POSTULAR" },
            { caso: "en revisión", postulacion: { estatus: EstatusPostulacion.EN_REVISION, motivoResolucion: null, editableHasta: gracia(-1) }, estado: "YA_POSTULADO" },
        ])("HZ-66 $caso: el botón recibe $estado", async ({ postulacion, estado }) => {
            mocks.findPostulacion.mockResolvedValue(postulacion);

            const pagina = await abrirPerfil(VACANTE_ID);

            expect(propsDelBotonPostular(pagina)).toMatchObject({ vacanteId: VACANTE_ID, estadoPostulacion: estado });
        });

        it("RN-POS-02 sin foto ni experiencia, con lo básico, el perfil está listo para postular", async () => {
            mocks.findPostulacion.mockResolvedValue(null);

            const pagina = await abrirPerfil(VACANTE_ID);

            expect(propsDelBotonPostular(pagina)).toMatchObject({ esPerfilCompleto: true, faltantesPerfil: [] });
        });

        it("RN-POS-02 pasa al botón solo lo que falta, para el aviso «Perfil Incompleto»", async () => {
            mocks.findUsuario.mockResolvedValue({
                id: USUARIO_ESTUDIANTE_ID, rol: RolUsuario.ESTUDIANTE,
                estudiante: { id: ESTUDIANTE_ID, cvArchivoId: null, estado: "Quintana Roo", municipio: "Othón P. Blanco", bio: null, habilidades: ["React"], perfil_completado_at: new Date() },
            });
            mocks.findPostulacion.mockResolvedValue(null);

            const pagina = await abrirPerfil(VACANTE_ID);

            expect(propsDelBotonPostular(pagina)).toMatchObject({ esPerfilCompleto: false, faltantesPerfil: ["Biografía", "CV"] });
        });

        it.each([
            { caso: "si puede postular", postulacion: null, sale: true },
            { caso: "no con una cancelada con la cuenta", postulacion: { estatus: EstatusPostulacion.CANCELADA, motivoResolucion: MOTIVO_CUENTA_DESACTIVADA, editableHasta: gracia(1) }, sale: false },
            { caso: "no con una cancelada fuera de la gracia", postulacion: { estatus: EstatusPostulacion.CANCELADA, motivoResolucion: null, editableHasta: gracia(-1) }, sale: false },
            { caso: "no con una ya enviada", postulacion: { estatus: EstatusPostulacion.ENVIADA, motivoResolucion: null, editableHasta: gracia(1) }, sale: false },
        ])("HZ-66 con la vacante guardada, el aviso «Continúa tu postulación» sale $caso", async ({ postulacion, sale }) => {
            mocks.leerIntencion.mockResolvedValue({ vacanteId: VACANTE_ID, redirect: "/x", usuarioId: USUARIO_ESTUDIANTE_ID });
            mocks.findPostulacion.mockResolvedValue(postulacion);

            const pagina = await abrirPerfil(VACANTE_ID);

            expect(contieneTexto(pagina, "Continúa tu postulación cuando estés listo.")).toBe(sale);
        });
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
