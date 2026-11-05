import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        grupoCarrera: { findUnique: vi.fn() },
        publicacionGrupoCarrera: { findMany: vi.fn() },
        carrera: { findMany: vi.fn() },
    },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { obtenerMiGrupoCarreraAction } from "./gruposCarrera";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { PERFIL_VISIBLE } from "@/lib/cuentas/visibilidad";

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUsuarioAutenticado).mockResolvedValue({ id: 40, estudiante: { id: 3, carreraId: 1 } } as never);
    vi.mocked(prisma.grupoCarrera.findUnique).mockResolvedValue({ id: 12, carreraId: 1, carrera: { id: 1 } } as never);
    vi.mocked(prisma.publicacionGrupoCarrera.findMany).mockResolvedValue([]);
    vi.mocked(prisma.carrera.findMany).mockResolvedValue([]);
});

describe("obtenerMiGrupoCarreraAction", () => {
    it("RN-GEN-05 oculta las publicaciones del grupo de cuentas que no se muestran, nunca las propias", async () => {
        await obtenerMiGrupoCarreraAction(undefined, "DUDA");

        const { where } = vi.mocked(prisma.publicacionGrupoCarrera.findMany).mock.calls[0][0]!;
        expect(where).toEqual({
            grupoId: 12, activo: true, ocultoPorModeracion: false, categoria: "DUDA",
            autorPerfil: { OR: [PERFIL_VISIBLE, { estudiante: { usuarioId: 40 } }] },
        });
    });
});
