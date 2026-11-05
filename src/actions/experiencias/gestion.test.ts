import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa } from "@prisma/client";

const mocks = vi.hoisted(() => ({ usuario: vi.fn(), experiencias: vi.fn() }));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.usuario }));
vi.mock("@/actions/comunidad/helpers", () => ({ obtenerOCrearPerfilComunidad: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { experienciaEstudiante: { findMany: mocks.experiencias } } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { obtenerMisExperienciasAction } from "./gestion";

function experiencia(id: number, empresa: unknown) {
    return { id, puestoFuncion: "Practicas", empresaId: empresa ? 4 : null, empresaNombreExterno: empresa ? null : "Externa", empresa, confirmaciones: [] };
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.usuario.mockResolvedValue({ id: 9, estudiante: { id: 42 } });
});

describe("obtenerMisExperienciasAction (RN-GEN-05)", () => {
    it("RN-GEN-05 una empresa que ya no se muestra aparece como Usuario no disponible, sin logo", async () => {
        mocks.experiencias.mockResolvedValue([
            experiencia(1, { id: 4, nombre_comercial: "Oculta", logo_url: "/a.png", estatus_verificacion: EstatusEmpresa.APROBADA, usuario: { estadoCuenta: EstadoCuenta.DESACTIVADA } }),
            experiencia(2, { id: 5, nombre_comercial: "Visible", logo_url: "/b.png", estatus_verificacion: EstatusEmpresa.APROBADA, usuario: { estadoCuenta: EstadoCuenta.ACTIVA } }),
            experiencia(3, null),
        ]);

        const [oculta, visible, externa] = await obtenerMisExperienciasAction();

        expect(mocks.experiencias.mock.calls[0][0].include.empresa.select).toMatchObject({
            estatus_verificacion: true, usuario: { select: { estadoCuenta: true } },
        });
        expect(oculta.empresa).toEqual({
            id: 4, nombre_comercial: "Usuario no disponible", logo_url: null,
            estatus_verificacion: EstatusEmpresa.APROBADA, disponible: false,
        });
        expect(oculta.puestoFuncion).toBe("Practicas");
        expect(visible.empresa).toMatchObject({ nombre_comercial: "Visible", logo_url: "/b.png", disponible: true });
        expect(externa.empresa).toBeNull();
        expect(externa.empresaNombreExterno).toBe("Externa");
    });
});
