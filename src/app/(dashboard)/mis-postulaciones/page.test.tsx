import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstadoCuenta, EstatusEmpresa } from "@prisma/client";

const mocks = vi.hoisted(() => ({ session: vi.fn(), usuario: vi.fn(), postulaciones: vi.fn(), conteo: vi.fn(), tarjeta: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: { findUnique: mocks.usuario },
        postulacion: { findMany: mocks.postulaciones, groupBy: mocks.conteo },
    },
}));
vi.mock("next/navigation", () => ({
    redirect: (ruta: string): never => { throw new Error(`REDIRECT:${ruta}`); },
}));
vi.mock("./PostulacionCard", () => ({ default: mocks.tarjeta }));

import MisPostulacionesPage from "./page";

function postulacion(id: number, empresa: { estatus_verificacion: EstatusEmpresa; estadoCuenta: EstadoCuenta }) {
    const fecha = new Date();
    return {
        id, estatus: "ACEPTADA", createdAt: fecha, canceladaAt: null, resueltaAt: fecha,
        asignacionPlaza: null, solicitudesContacto: [], eventos: [],
        vacante: {
            id: 3, titulo: "Practicas", estatus: "CERRADA",
            empresa: {
                id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png",
                estatus_verificacion: empresa.estatus_verificacion, usuario: { estadoCuenta: empresa.estadoCuenta },
            },
        },
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.session.mockResolvedValue({ userId: 9 });
    mocks.usuario.mockResolvedValue({ estudiante: { id: 42 } });
    mocks.conteo.mockResolvedValue([]);
    mocks.tarjeta.mockReturnValue(null);
});

describe("MisPostulacionesPage (RN-GEN-05)", () => {
    it("RN-GEN-05 lee solo los datos de la empresa que la tarjeta muestra y si se muestra", async () => {
        mocks.postulaciones.mockResolvedValue([]);
        renderToStaticMarkup(await MisPostulacionesPage({}));
        expect(mocks.postulaciones.mock.calls[0][0].include.vacante.include.empresa).toEqual({
            select: {
                id: true, nombre_comercial: true, logo_url: true,
                estatus_verificacion: true, usuario: { select: { estadoCuenta: true } },
            },
        });
    });

    it("RN-GEN-05 una empresa desactivada o suspendida aparece como Usuario no disponible, sin logo", async () => {
        mocks.postulaciones.mockResolvedValue([
            postulacion(1, { estatus_verificacion: EstatusEmpresa.APROBADA, estadoCuenta: EstadoCuenta.DESACTIVADA }),
            postulacion(2, { estatus_verificacion: EstatusEmpresa.SUSPENDIDA, estadoCuenta: EstadoCuenta.ACTIVA }),
            postulacion(3, { estatus_verificacion: EstatusEmpresa.APROBADA, estadoCuenta: EstadoCuenta.ACTIVA }),
        ]);

        renderToStaticMarkup(await MisPostulacionesPage({}));

        const empresas = mocks.tarjeta.mock.calls.map(([props]) => [props.postulacion.id, props.postulacion.vacante.empresa]);
        expect(empresas).toEqual([
            [1, { id: 4, nombre_comercial: "Usuario no disponible", logo_url: null, estatus_verificacion: "APROBADA", disponible: false }],
            [2, { id: 4, nombre_comercial: "Usuario no disponible", logo_url: null, estatus_verificacion: "SUSPENDIDA", disponible: false }],
            [3, { id: 4, nombre_comercial: "Empresa Real", logo_url: "/logo.png", estatus_verificacion: "APROBADA", disponible: true }],
        ]);
        expect(mocks.tarjeta.mock.calls[0][0].postulacion).toMatchObject({ estatus: "ACEPTADA", vacante: { titulo: "Practicas" } });
    });

    it("RN-GEN-05 no manda al navegador la copia de la vacante, que trae el nombre real de la empresa", async () => {
        mocks.postulaciones.mockResolvedValue([]);
        renderToStaticMarkup(await MisPostulacionesPage({}));
        expect(mocks.postulaciones.mock.calls[0][0].omit).toEqual({ vacante_snapshot: true });
    });

    it("RN-GEN-05 la invitación de chat de una empresa que ya no se muestra no se anuncia", async () => {
        const invitacion = { id: 70, estatus: "PENDIENTE" };
        mocks.postulaciones.mockResolvedValue([
            { ...postulacion(1, { estatus_verificacion: EstatusEmpresa.SUSPENDIDA, estadoCuenta: EstadoCuenta.ACTIVA }), solicitudesContacto: [invitacion] },
            { ...postulacion(2, { estatus_verificacion: EstatusEmpresa.APROBADA, estadoCuenta: EstadoCuenta.ACTIVA }), solicitudesContacto: [invitacion] },
        ]);

        renderToStaticMarkup(await MisPostulacionesPage({}));

        const invitaciones = mocks.tarjeta.mock.calls.map(([props]) => [props.postulacion.id, props.postulacion.solicitudesContacto]);
        expect(invitaciones).toEqual([[1, []], [2, [invitacion]]]);
    });
});
