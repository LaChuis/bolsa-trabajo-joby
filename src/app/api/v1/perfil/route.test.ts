// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUniqueUserMock, updateEstudianteMock, getSessionMock } = vi.hoisted(() => ({
    findUniqueUserMock: vi.fn(),
    updateEstudianteMock: vi.fn(),
    getSessionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: findUniqueUserMock,
        },
        estudiante: {
            update: updateEstudianteMock,
        },
    },
}));

vi.mock("@/lib/session", () => ({
    getSession: getSessionMock,
}));

import { GET, PATCH } from "./route";

describe("API v1 Perfil (/api/v1/perfil)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    describe("GET /api/v1/perfil", () => {
        it("retorna 401 si no hay token o sesión", async () => {
            getSessionMock.mockResolvedValueOnce(null);

            const req = new Request("http://localhost:3000/api/v1/perfil");
            const res = await GET(req);
            const json = await res.json();

            expect(res.status).toBe(401);
            expect(json.error).toBe("No autorizado");
        });

        it("retorna 403 si el rol no es ESTUDIANTE", async () => {
            getSessionMock.mockResolvedValueOnce({ userId: 5 });
            findUniqueUserMock.mockResolvedValueOnce({
                id: 5,
                correo: "empresa@test.com",
                rol: "EMPRESA",
                activo: true,
                deletedAt: null,
                estudiante: null,
            });

            const req = new Request("http://localhost:3000/api/v1/perfil");
            const res = await GET(req);
            const json = await res.json();

            expect(res.status).toBe(403);
            expect(json.error).toContain("No autorizado");
        });

        it("retorna 200 y los datos completos requeridos: matrícula, periodo académico, carrera y universidad", async () => {
            getSessionMock.mockResolvedValueOnce({ userId: 10 });
            findUniqueUserMock.mockResolvedValueOnce({
                id: 10,
                correo: "estudiante@utch.edu.mx",
                rol: "ESTUDIANTE",
                activo: true,
                deletedAt: null,
                verifiedAt: new Date(),
                estudiante: {
                    id: 42,
                    nombre: "Ana",
                    apellidoPaterno: "Gómez",
                    apellidoMaterno: "Ruiz",
                    matricula: "202300042",
                    foto_perfil_url: "https://ejemplo.com/foto.jpg",
                    estado: "Quintana Roo",
                    municipio: "Othón P. Blanco",
                    estatus_academico: "ACTIVO",
                    periodo_academico: 7,
                    bio: "Desarrolladora apasionada",
                    habilidades: ["TypeScript", "React"],
                    idiomas: ["Español", "Inglés"],
                    cv_url: null,
                    reubicacion: "DISPONIBLE",
                    tipos_contrato: ["ESTADIA"],
                    perfil_completado_at: new Date(),
                    carrera: {
                        id: 3,
                        nombre: "Ingeniería en Desarrollo y Gestión de Software",
                    },
                    universidad: {
                        id: 1,
                        nombre: "Universidad Tecnológica de Chetumal",
                        siglas: "UTCH",
                        tipo_periodo: "CUATRIMESTRE",
                    },
                },
            });

            const req = new Request("http://localhost:3000/api/v1/perfil", {
                headers: { authorization: "Bearer token-valido" },
            });
            const res = await GET(req);
            const json = await res.json();

            expect(res.status).toBe(200);
            expect(json.success).toBe(true);
            expect(json.data).toBeDefined();

            // 1. Matrícula
            expect(json.data.matricula).toBe("202300042");

            // 2. Periodo académico
            expect(json.data.periodo_academico).toBe(7);
            expect(json.data.periodo_academico_texto).toBe("7° cuatrimestre");

            // 3. Carrera
            expect(json.data.carrera).toEqual({
                id: 3,
                nombre: "Ingeniería en Desarrollo y Gestión de Software",
            });

            // 4. Universidad
            expect(json.data.universidad).toEqual({
                id: 1,
                nombre: "Universidad Tecnológica de Chetumal",
                siglas: "UTCH",
                tipo_periodo: "CUATRIMESTRE",
            });

            // Datos personales adicionales
            expect(json.data.nombre).toBe("Ana");
            expect(json.data.apellidoPaterno).toBe("Gómez");
            expect(json.data.nombreCompleto).toBe("Ana Gómez Ruiz");
            expect(json.data.correo).toBe("estudiante@utch.edu.mx");
            expect(json.data.foto_perfil_url).toBe("https://ejemplo.com/foto.jpg");
        });
    });

    describe("PATCH /api/v1/perfil", () => {
        it("actualiza campos permitidos del perfil", async () => {
            getSessionMock.mockResolvedValueOnce({ userId: 10 });
            findUniqueUserMock.mockResolvedValueOnce({
                id: 10,
                rol: "ESTUDIANTE",
                activo: true,
                deletedAt: null,
                estudiante: { id: 42 },
            });
            updateEstudianteMock.mockResolvedValueOnce({
                id: 42,
                bio: "Nueva bio profesional",
                habilidades: ["Node.js", "Docker"],
                idiomas: ["Español"],
                municipio: "Benito Juárez",
                estado: "Quintana Roo",
            });

            const req = new Request("http://localhost:3000/api/v1/perfil", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    bio: "Nueva bio profesional",
                    habilidades: ["Node.js", "Docker"],
                }),
            });

            const res = await PATCH(req);
            const json = await res.json();

            expect(res.status).toBe(200);
            expect(json.success).toBe(true);
            expect(json.data.bio).toBe("Nueva bio profesional");
        });
    });
});
