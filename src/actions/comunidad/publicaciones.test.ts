import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        bloqueo: { findMany: vi.fn() },
        seguimiento: { findMany: vi.fn() },
        publicacion: { findMany: vi.fn(), findUnique: vi.fn() },
        $transaction: vi.fn(),
    },
}));
vi.mock("./helpers", async (importOriginal) => ({
    ...(await importOriginal<typeof import("./helpers")>()),
    obtenerOCrearPerfilComunidad: vi.fn(),
}));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: vi.fn(() => ({ permitido: true })) }));
vi.mock("@/lib/notificaciones/crearNotificacion", () => ({ crearNotificacion: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
    compartirPublicacionAction, establecerReaccionAction, obtenerMuroComunidadAction,
} from "./publicaciones";
import { PUBLICACION_DE_AUTOR_VISIBLE, obtenerOCrearPerfilComunidad } from "./helpers";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { AVISO_CUENTA_NO_DISPONIBLE, USUARIO_NO_DISPONIBLE } from "@/lib/cuentas/visibilidad";

const MI_PERFIL_ID = 5;
const usuarioEstudiante = { id: 40, rol: "ESTUDIANTE", estudiante: { id: 3, carreraId: 1 }, empresa: null };
const publicacionDe = (autorPerfil: object, cambios: object = {}) => ({
    id: 77, activa: true, ocultaPorModeracion: false, autorPerfilId: 9, creadoPorUsuarioId: 50,
    autorPerfil, empresa: null, ...cambios,
});
const estudianteCon = (estadoCuenta: string) => ({ estudiante: { usuario: { estadoCuenta } }, empresa: null });
const empresaCon = (estatus_verificacion: string) => ({
    estudiante: null, empresa: { estatus_verificacion, usuario: { estadoCuenta: "ACTIVA" } },
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUsuarioAutenticado).mockResolvedValue(usuarioEstudiante as never);
    vi.mocked(obtenerOCrearPerfilComunidad).mockResolvedValue(
        { perfil: { id: MI_PERFIL_ID }, tipo: "ESTUDIANTE", entidadId: 3 } as never,
    );
    vi.mocked(prisma.bloqueo.findMany).mockResolvedValue([]);
    vi.mocked(prisma.publicacion.findMany).mockResolvedValue([]);
});

describe("obtenerMuroComunidadAction", () => {
    it("RN-GEN-05 solo pide publicaciones de autores que se muestran, y siempre las propias", async () => {
        await obtenerMuroComunidadAction();

        const { where } = vi.mocked(prisma.publicacion.findMany).mock.calls[0][0]!;
        expect(where).toMatchObject({
            AND: [{ OR: [{ autorPerfilId: MI_PERFIL_ID }, PUBLICACION_DE_AUTOR_VISIBLE] }],
        });
        expect(PUBLICACION_DE_AUTOR_VISIBLE).toEqual({
            autorPerfil: { OR: [{ estudiante: { usuario: { estadoCuenta: "ACTIVA" } } }, { empresa: { usuario: { estadoCuenta: "ACTIVA" }, estatus_verificacion: "APROBADA" } }] },
            OR: [{ empresaId: null }, { empresa: { usuario: { estadoCuenta: "ACTIVA" }, estatus_verificacion: "APROBADA" } }],
        });
    });

    it("DEC-090 con las acreditaciones apagadas no pide las tarjetas de logro ya publicadas", async () => {
        vi.stubEnv("INTERRUPTOR_ACREDITACIONES", undefined);

        await obtenerMuroComunidadAction();

        const { where } = vi.mocked(prisma.publicacion.findMany).mock.calls[0][0]!;
        expect(where?.AND).toContainEqual({ experienciaId: null });
        vi.unstubAllEnvs();
    });

    it("RN-GEN-05 sin sesión también oculta las publicaciones de cuentas que no se muestran", async () => {
        vi.mocked(getUsuarioAutenticado).mockResolvedValue(null);

        await obtenerMuroComunidadAction();

        const { where } = vi.mocked(prisma.publicacion.findMany).mock.calls[0][0]!;
        expect(where).toMatchObject({ audiencia: "PUBLICA", AND: [PUBLICACION_DE_AUTOR_VISIBLE] });
    });

    it("RN-GEN-05 en una tarjeta de logro la empresa que no se muestra sale como Usuario no disponible, sin logo ni enlace", async () => {
        vi.mocked(prisma.publicacion.findMany).mockResolvedValue([{
            id: 1, contenido: "Terminé mi estadía", audiencia: "COMUNIDAD_JOBY", createdAt: new Date(),
            autorPerfilId: 9, empresa: null, autorPerfil: { estudiante: null }, vacante: null,
            conteoReacciones: 0, conteoComentarios: 0, reacciones: [],
            experiencia: {
                id: 8, puestoFuncion: "Desarrollo", tipo: "ESTADIA_PRACTICAS", fechaInicio: new Date(),
                empresaNombreExterno: null, competenciasAcreditadas: [], comentarioEmpresa: "Buen trabajo",
                empresa: {
                    id: 2, nombre_comercial: "Empresa Oculta", logo_url: "https://logo.test/x.png",
                    estatus_verificacion: "APROBADA", usuario: { estadoCuenta: "DESACTIVADA" },
                },
                estudiante: {
                    id: 3, nombre: "Ana", apellidoPaterno: "Paz", apellidoMaterno: null, foto_perfil_url: null,
                    carrera: { nombre: "TI" }, usuario: { estadoCuenta: "ACTIVA" },
                },
            },
        }] as never);

        const res = await obtenerMuroComunidadAction();
        const logro = res.publicaciones![0].experiencia!;

        expect(logro.empresa).toBeNull();
        expect(logro.empresaNombreExterno).toBe(USUARIO_NO_DISPONIBLE);
        expect(logro.comentarioEmpresa).toBe("Buen trabajo");
        expect(logro.estudiante).toEqual({
            id: 3, nombre: "Ana", apellidoPaterno: "Paz", apellidoMaterno: null, foto_perfil_url: null,
            carrera: { nombre: "TI" },
        });
        expect(JSON.stringify(logro)).not.toContain("Empresa Oculta");
        expect(JSON.stringify(logro)).not.toContain("logo.test");
    });

    it.each([
        { caso: "compartió su perfil", perfil_publico: true, enlace: true },
        { caso: "no compartió su perfil", perfil_publico: false, enlace: false },
    ])("RN-GEN-03 (HZ-76) el autor estudiante que $caso lleva el enlace firmado: $enlace", async ({ perfil_publico, enlace }) => {
        const { enlacePerfilPublico } = await import("@/lib/perfilPublico/enlace");
        vi.mocked(prisma.publicacion.findMany).mockResolvedValue([{
            id: 1, contenido: "Hola", audiencia: "PUBLICA", createdAt: new Date(), autorPerfilId: 9, empresa: null,
            vacante: null, experiencia: null, conteoReacciones: 0, conteoComentarios: 0, reacciones: [],
            autorPerfil: { estudiante: { id: 3, nombre: "Ana", apellidoPaterno: "Paz", foto_perfil_url: null, carrera: { nombre: "TI" }, perfil_publico } },
        }] as never);

        const res = await obtenerMuroComunidadAction();
        const autor = res.publicaciones![0].autorEstudiante!;

        expect(autor.enlacePerfil).toBe(enlace ? enlacePerfilPublico(3) : null);
        expect(autor).not.toHaveProperty("perfil_publico");
        const consulta = vi.mocked(prisma.publicacion.findMany).mock.calls[0][0] as { include: { autorPerfil: { include: { estudiante: { select: object } } } } };
        expect(consulta.include.autorPerfil.include.estudiante.select).toMatchObject({ perfil_publico: true });
    });
});

describe("interacciones con una publicación", () => {
    it.each([
        { caso: "estudiante desactivado", autor: estudianteCon("DESACTIVADA") },
        { caso: "estudiante con baja solicitada", autor: estudianteCon("BAJA_SOLICITADA") },
        { caso: "empresa no aprobada", autor: empresaCon("SUSPENDIDA") },
    ])("RN-GEN-05 no se reacciona ni se comparte la publicación de un $caso", async ({ autor }) => {
        vi.mocked(prisma.publicacion.findUnique).mockResolvedValue(publicacionDe(autor) as never);

        expect(await establecerReaccionAction({ publicacionId: 77, meGusta: true }))
            .toEqual({ error: AVISO_CUENTA_NO_DISPONIBLE });
        expect(await compartirPublicacionAction({ publicacionId: 77, plataforma: "LINK_COPIADO" }))
            .toEqual({ error: AVISO_CUENTA_NO_DISPONIBLE });
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("RN-EMP-07 una empresa suspendida no da «me gusta», pero sí puede quitarlo (DEC-026, DEC-064)", async () => {
        vi.mocked(getUsuarioAutenticado).mockResolvedValue({
            id: 70, rol: "EMPRESA", estudiante: null, empresa: { id: 2, estatus_verificacion: "SUSPENDIDA", primeraAprobacionAt: new Date() },
        } as never);
        vi.mocked(prisma.publicacion.findUnique).mockResolvedValue(publicacionDe(estudianteCon("ACTIVA")) as never);
        vi.mocked(prisma.$transaction).mockResolvedValue(0 as never);

        expect(await establecerReaccionAction({ publicacionId: 77, meGusta: true }))
            .toEqual({ error: "Tu cuenta está suspendida: mientras tanto no puedes comentar ni dar «me gusta»." });
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(await establecerReaccionAction({ publicacionId: 77, meGusta: false })).toMatchObject({ success: true });
    });

    it("RN-GEN-05 quitar la reacción a la publicación de una cuenta oculta sí se puede", async () => {
        vi.mocked(prisma.publicacion.findUnique).mockResolvedValue(publicacionDe(estudianteCon("DESACTIVADA")) as never);
        vi.mocked(prisma.$transaction).mockResolvedValue(0 as never);

        expect(await establecerReaccionAction({ publicacionId: 77, meGusta: false })).toMatchObject({ success: true });
        expect(prisma.$transaction).toHaveBeenCalled();
    });

    it("RN-GEN-05 la publicación propia nunca se bloquea", async () => {
        vi.mocked(prisma.publicacion.findUnique).mockResolvedValue(
            publicacionDe(empresaCon("PENDIENTE"), { autorPerfilId: MI_PERFIL_ID }) as never,
        );
        vi.mocked(prisma.$transaction).mockResolvedValue(1 as never);

        expect(await establecerReaccionAction({ publicacionId: 77, meGusta: true })).toMatchObject({ success: true });
        expect(prisma.$transaction).toHaveBeenCalled();
    });
});
