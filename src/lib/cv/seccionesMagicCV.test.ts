import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ experiencia: vi.fn(), proyecto: vi.fn(), educacion: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        experiencia: { updateMany: mocks.experiencia },
        proyecto: { updateMany: mocks.proyecto },
        educacionExtra: { updateMany: mocks.educacion },
    },
}));

import { actualizarSeccionesPropias } from "./seccionesMagicCV";

beforeEach(() => {
    vi.resetAllMocks();
    for (const m of Object.values(mocks)) m.mockResolvedValue({ count: 1 });
});

describe("Magic CV: solo se cambian las secciones del propio estudiante (HZ-121)", () => {
    it("HZ-121 cada cambio se filtra por el estudiante de la sesión, aunque el id sea de otro", async () => {
        await actualizarSeccionesPropias(3, {
            experiencias: [{ id: 99, puesto: "Puesto", empresa: "Empresa", logros: ["Logro"] }],
            proyectos: [{ id: "41", nombre: "Proyecto", puntos_clave: ["Punto"] }],
            educacion_extra: [{ id: 7, titulo: "TSU", institucion: "UT Chetumal", año: "2024" }],
        });

        expect(mocks.experiencia).toHaveBeenCalledWith({
            where: { id: 99, estudianteId: 3 },
            data: { puesto: "Puesto", empresa: "Empresa", logros: ["Logro"] },
        });
        expect(mocks.proyecto).toHaveBeenCalledWith({
            where: { id: 41, estudianteId: 3 },
            data: { nombre: "Proyecto", puntos_clave: ["Punto"] },
        });
        expect(mocks.educacion).toHaveBeenCalledWith({
            where: { id: 7, estudianteId: 3 },
            data: { titulo: "TSU", institucion: "UT Chetumal", año: 2024 },
        });
    });

    it("HZ-121 sin id válido no se toca nada", async () => {
        await actualizarSeccionesPropias(3, {
            experiencias: [{ puesto: "Sin id" }, { id: "abc" }, { id: 0 }, { id: -5 }, null, "texto"],
            proyectos: "no es una lista",
            educacion_extra: [{ id: 2.5 }],
        });
        expect(mocks.experiencia).not.toHaveBeenCalled();
        expect(mocks.proyecto).not.toHaveBeenCalled();
        expect(mocks.educacion).not.toHaveBeenCalled();
    });

    it("los valores con un tipo que no corresponde no se escriben", async () => {
        await actualizarSeccionesPropias(3, {
            experiencias: [{ id: 1, puesto: 123, empresa: "Empresa", logros: ["bien", 5] }],
            educacion_extra: [{ id: 2, titulo: "Curso" }],
        });
        expect(mocks.experiencia).toHaveBeenCalledWith({
            where: { id: 1, estudianteId: 3 },
            data: { puesto: undefined, empresa: "Empresa", logros: undefined },
        });
        // Como antes: sin año, queda vacío
        expect(mocks.educacion).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ año: null }) }));
    });

    it("si una fila falla, las demás se guardan", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.experiencia.mockRejectedValueOnce(new Error("se cayó la base"));
        await actualizarSeccionesPropias(3, { experiencias: [{ id: 1, puesto: "A" }, { id: 2, puesto: "B" }] });
        expect(mocks.experiencia).toHaveBeenCalledTimes(2);
        expect(error).toHaveBeenCalledOnce();
        error.mockRestore();
    });
});
