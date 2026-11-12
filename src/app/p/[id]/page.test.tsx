import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta } from "@prisma/client";
import { PERFIL_VISIBLE } from "@/lib/cuentas/visibilidad";

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    getUsuarioAutenticado: vi.fn(),
    estadoRelacion: vi.fn(),
    findEstudiante: vi.fn(),
    findPerfil: vi.fn(),
    findPerfilVisitante: vi.fn(),
    findPublicaciones: vi.fn(),
    contarSeguimientos: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.getUsuarioAutenticado }));
vi.mock("@/actions/comunidad/solicitudesSeguimiento", () => ({
    obtenerEstadoRelacionCompletoAction: mocks.estadoRelacion,
}));
vi.mock("@/lib/utils/encryption", () => ({ decryptId: () => ESTUDIANTE_ID, encryptId: (id: number) => `cifrado-${id}` }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        estudiante: { findUnique: mocks.findEstudiante },
        perfilComunidad: { findUnique: mocks.findPerfil, findFirst: mocks.findPerfilVisitante },
        publicacion: { findMany: mocks.findPublicaciones },
        seguimiento: { count: mocks.contarSeguimientos },
    },
}));
vi.mock("next/navigation", () => ({ notFound: (): never => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/components/comunidad/BotonSeguirEstudiante", () => ({ default: () => null }));
vi.mock("@/components/comunidad/PublicacionCard", () => ({ default: () => null }));

import PublicProfilePage from "./page";

const ESTUDIANTE_ID = 3;
const USUARIO_ID = 7;
const PERFIL_ID = 11;

function estudianteFixture(estadoCuenta: EstadoCuenta) {
    return {
        id: ESTUDIANTE_ID,
        usuarioId: USUARIO_ID,
        usuario: { estadoCuenta },
        perfil_publico: true,
        nombre: "Ana",
        apellidoPaterno: "Pérez",
        apellidoMaterno: null,
        foto_perfil_url: null,
        bio: null,
        matricula: "A1",
        estado: null,
        municipio: null,
        reubicacion: "NO_DISPONIBLE",
        tipos_contrato: [],
        habilidades: [],
        idiomas: [],
        cvArchivo: null,
        carrera: { nombre: "Software" },
        universidad: { nombre: "UT Chetumal", siglas: "UTCH" },
        experienciasAcreditadas: [],
        proyectos: [],
        educacion_extra: [],
        compartir_experiencia: false,
        compartir_proyectos: false,
        compartir_habilidades: false,
        compartir_idiomas: false,
        compartir_educacion: false,
    };
}

async function abrirPerfil(): Promise<string> {
    const pagina = await PublicProfilePage({ params: Promise.resolve({ id: "cifrado-3" }) });
    return renderToStaticMarkup(pagina as ReactElement);
}

describe("/p/[id] (perfil público del estudiante)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getSession.mockResolvedValue(null);
        mocks.getUsuarioAutenticado.mockResolvedValue(null);
        mocks.findPerfil.mockResolvedValue({ id: PERFIL_ID, presenciaSocialActiva: true });
        mocks.findPublicaciones.mockResolvedValue([]);
        mocks.contarSeguimientos.mockResolvedValue(0);
    });

    it("RN-GEN-05: lee el estado de la cuenta del estudiante", async () => {
        mocks.findEstudiante.mockResolvedValue(estudianteFixture(EstadoCuenta.ACTIVA));

        await abrirPerfil();

        const { include } = mocks.findEstudiante.mock.calls[0][0];
        expect(include.usuario).toEqual({ select: { estadoCuenta: true } });
    });

    it.each([EstadoCuenta.DESACTIVADA, EstadoCuenta.BAJA_SOLICITADA, EstadoCuenta.PENDIENTE])(
        "RN-GEN-05: con la cuenta %s se muestra como perfil no disponible, sin datos ni publicaciones",
        async (estado) => {
            mocks.findEstudiante.mockResolvedValue(estudianteFixture(estado));

            const html = await abrirPerfil();

            expect(html).toContain("Acceso Restringido");
            expect(html).not.toContain("Ana");
            expect(mocks.findPublicaciones).not.toHaveBeenCalled();
            expect(mocks.contarSeguimientos).not.toHaveBeenCalled();
        },
    );

    it("RN-GEN-05: su dueño sí ve su propio perfil aunque la cuenta no esté activa", async () => {
        mocks.findEstudiante.mockResolvedValue(estudianteFixture(EstadoCuenta.PENDIENTE));
        mocks.getSession.mockResolvedValue({ userId: USUARIO_ID });

        const html = await abrirPerfil();

        expect(html).not.toContain("Acceso Restringido");
        expect(html).toContain("Ana");
    });

    it("RN-GEN-05: seguidores y seguidos solo cuentan perfiles que se pueden mostrar", async () => {
        mocks.findEstudiante.mockResolvedValue(estudianteFixture(EstadoCuenta.ACTIVA));

        const html = await abrirPerfil();

        expect(html).toContain("Ana");
        expect(mocks.contarSeguimientos).toHaveBeenCalledWith({
            where: { seguidoPerfilId: PERFIL_ID, seguidor: PERFIL_VISIBLE },
        });
        expect(mocks.contarSeguimientos).toHaveBeenCalledWith({
            where: { seguidorPerfilId: PERFIL_ID, seguido: PERFIL_VISIBLE },
        });
    });
});
