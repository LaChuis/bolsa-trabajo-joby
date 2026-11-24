// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
    getSession: vi.fn(), usuario: vi.fn(), estudiante: vi.fn(), actualizar: vi.fn(), completo: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getSession: m.getSession }));
vi.mock("@/lib/prisma", () => ({
    prisma: { user: { findUnique: m.usuario }, estudiante: { findUnique: m.estudiante, update: m.actualizar } },
}));
vi.mock("@/lib/syncPerfilEstudiante", () => ({ marcarPerfilCompletoSiAplica: m.completo }));

import { GET, PATCH } from "./route";

const ESTUDIANTE = {
    id: 30, nombre: "Ana", apellidoPaterno: "Pérez", apellidoMaterno: null, matricula: "2300012345", periodo_academico: 4,
    foto_perfil_url: null, estatus_academico: "ACTIVO", carrera: { id: 2, nombre: "Software" },
    universidad: { id: 1, nombre: "UT Chetumal", siglas: "UTCH", tipo_periodo: "CUATRIMESTRAL" },
    estado: "Quintana Roo", municipio: "Othón P. Blanco", bio: "Hola", habilidades: ["React"], idiomas: ["Inglés"],
    reubicacion: "NO", tipos_contrato: [], perfil_completado_at: null, cvArchivoId: 55,
};

const pedir = (metodo: "GET" | "PATCH", cuerpo?: unknown) => new Request("http://localhost/api/v1/perfil", {
    method: metodo, headers: { authorization: "Bearer t", "content-type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
});

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.getSession.mockResolvedValue({ userId: 3 });
    m.usuario.mockResolvedValue({ id: 3, correo: "ana@utchetumal.edu.mx", rol: "ESTUDIANTE", estadoCuenta: "ACTIVA", estudiante: { id: 30 } });
    m.estudiante.mockResolvedValue(ESTUDIANTE);
    m.actualizar.mockImplementation(async ({ data }) => ({ id: 30, ...data }));
    m.completo.mockResolvedValue(false);
});

describe("GET /api/v1/perfil (f502330, adaptado)", () => {
    it("devuelve los datos académicos y del perfil; del CV solo si existe", async () => {
        const respuesta = await GET(pedir("GET"));
        expect(respuesta.status).toBe(200);
        const { data } = await respuesta.json();
        expect(data).toMatchObject({
            id: 30, usuarioId: 3, correo: "ana@utchetumal.edu.mx", nombreCompleto: "Ana Pérez", matricula: "2300012345",
            periodo_academico_texto: "4° cuatrimestre", carrera: { id: 2, nombre: "Software" }, municipio: "Othón P. Blanco",
            tieneCV: true,
        });
        expect(data).not.toHaveProperty("cvArchivoId");
    });

    it("sin sesión responde 401 sin consultar la base", async () => {
        m.getSession.mockResolvedValue(null);
        expect((await GET(pedir("GET"))).status).toBe(401);
        expect(m.usuario).not.toHaveBeenCalled();
    });

    it.each([
        ["una empresa", { rol: "EMPRESA", estadoCuenta: "ACTIVA", estudiante: null }],
        ["un estudiante con la cuenta desactivada (DEC-014)", { rol: "ESTUDIANTE", estadoCuenta: "DESACTIVADA", estudiante: { id: 30 } }],
        ["un estudiante con la baja solicitada", { rol: "ESTUDIANTE", estadoCuenta: "BAJA_SOLICITADA", estudiante: { id: 30 } }],
    ])("%s recibe 403", async (_caso, cuenta) => {
        m.usuario.mockResolvedValue({ id: 3, correo: "x@y.test", ...cuenta });
        expect((await GET(pedir("GET"))).status).toBe(403);
        expect(m.estudiante).not.toHaveBeenCalled();
    });
});

describe("PATCH /api/v1/perfil (f502330, adaptado)", () => {
    it("actualiza solo lo que llega, con las habilidades como en la web, y revisa si el perfil quedó completo", async () => {
        const respuesta = await PATCH(pedir("PATCH", { bio: "  Desarrolladora  ", habilidades: ["react", " TYPESCRIPT ", ""] }));
        expect(respuesta.status).toBe(200);
        expect(m.actualizar).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 30 }, data: { bio: "Desarrolladora", habilidades: ["React", "Typescript"] },
        }));
        expect(m.completo).toHaveBeenCalledWith(30);
    });

    it.each([
        ["una biografía de más de 1,000 caracteres", { bio: "x".repeat(1_001) }],
        ["más de 50 habilidades", { habilidades: Array.from({ length: 51 }, (_, i) => `H${i}`) }],
        ["un campo que no se puede cambiar desde la app", { matricula: "999" }],
        ["un cuerpo que no es JSON", null],
    ])("rechaza %s sin escribir", async (_caso, cuerpo) => {
        expect((await PATCH(pedir("PATCH", cuerpo))).status).toBe(400);
        expect(m.actualizar).not.toHaveBeenCalled();
    });

    it("una empresa no puede actualizar un perfil", async () => {
        m.usuario.mockResolvedValue({ id: 3, correo: "x@y.test", rol: "EMPRESA", estadoCuenta: "ACTIVA", estudiante: null });
        expect((await PATCH(pedir("PATCH", { bio: "x" }))).status).toBe(403);
        expect(m.actualizar).not.toHaveBeenCalled();
    });
});
