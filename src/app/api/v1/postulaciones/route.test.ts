import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa } from "@prisma/client";

const mocks = vi.hoisted(() => ({ session: vi.fn(), usuario: vi.fn(), postulaciones: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/prisma", () => ({
    prisma: { user: { findUnique: mocks.usuario }, postulacion: { findMany: mocks.postulaciones } },
}));
vi.mock("@/actions/postulaciones", () => ({ postularVacanteAction: vi.fn() }));

import { GET } from "./route";

function postulacion(id: number, estadoCuenta: EstadoCuenta, estatus_verificacion: EstatusEmpresa = EstatusEmpresa.APROBADA) {
    return {
        id, estatus: "ACEPTADA", editableHasta: new Date("2026-10-01T12:05:00Z"), createdAt: new Date("2026-10-01T12:00:00Z"),
        vacante: {
            id: 3, titulo: "Practicas", modalidad: "REMOTO", tipo_contrato: "ESTADIA", estado: null, municipio: null,
            sueldo_min: null, sueldo_max: null, fecha_limite: null, estatus: "CERRADA",
            empresa: { id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png", estatus_verificacion, usuario: { estadoCuenta } },
        },
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.session.mockResolvedValue({ userId: 9 });
    mocks.usuario.mockResolvedValue({ id: 9, rol: "ESTUDIANTE", estadoCuenta: "ACTIVA", estudiante: { id: 42 } });
});

describe("GET /api/v1/postulaciones (RN-GEN-05)", () => {
    it("RN-GEN-05 la app recibe a una empresa que ya no se muestra como Usuario no disponible, sin logo", async () => {
        mocks.postulaciones.mockResolvedValue([
            postulacion(1, EstadoCuenta.DESACTIVADA),
            postulacion(2, EstadoCuenta.ACTIVA, EstatusEmpresa.SUSPENDIDA),
            postulacion(3, EstadoCuenta.ACTIVA),
        ]);

        const respuesta = await GET(new Request("http://localhost/api/v1/postulaciones"));
        const { data } = await respuesta.json();

        expect(respuesta.status).toBe(200);
        expect(mocks.postulaciones.mock.calls[0][0].include.vacante.select.empresa.select).toMatchObject({
            estatus_verificacion: true, usuario: { select: { estadoCuenta: true } },
        });
        expect(data.map((p: { vacante: { empresa: unknown } }) => p.vacante.empresa)).toEqual([
            { id: 4, nombre_comercial: "Usuario no disponible", logo_url: null, disponible: false },
            { id: 4, nombre_comercial: "Usuario no disponible", logo_url: null, disponible: false },
            { id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png", disponible: true },
        ]);
        expect(data[0]).toMatchObject({ id: 1, estatus: "ACEPTADA", vacante: { titulo: "Practicas" } });
    });
});
