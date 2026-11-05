import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusEmpresa, EstatusVacante, RolUsuario } from "@prisma/client";
import type { ComponentProps } from "react";
import type { Empresa, User, Vacante } from "@prisma/client";

const mocks = vi.hoisted(() => ({ session: vi.fn(), usuario: vi.fn(), vacante: vi.fn(), decode: vi.fn(), tabla: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.usuario }, vacante: { findUnique: mocks.vacante } } }));
vi.mock("@/lib/utils/hash", () => ({ decodeId: mocks.decode }));
vi.mock("next/navigation", () => ({
    redirect: (ruta: string): never => { throw new Error(`REDIRECT:${ruta}`); },
    notFound: (): never => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/components/empresa/TablaCandidatosClient", () => ({ default: mocks.tabla }));

import CandidatosVacantePage from "./page";

type PropsTabla = ComponentProps<typeof import("@/components/empresa/TablaCandidatosClient").default>;
type Cuenta = Pick<User, "id" | "correo" | "rol" | "estadoCuenta" | "deletedAt" | "verifiedAt"> & {
    empresa: Pick<Empresa, "id" | "usuarioId" | "estatus_verificacion"> | null;
    estudiante: null;
    admin: null;
};
let cuenta: Cuenta;
let vacante: Pick<Vacante, "id" | "empresaId" | "titulo" | "estatus" | "procesoConcluidoAt" | "createdAt"> & {
    empresa: { usuarioId: number };
    postulaciones: Array<PropsTabla["candidatos"][number] & { editableHasta: Date }>;
};

async function htmlPagina() {
    return renderToStaticMarkup(await CandidatosVacantePage({ params: Promise.resolve({ vacanteHashId: "hash-5" }) }));
}

beforeEach(() => {
    vi.resetAllMocks();
    cuenta = {
        id: 7, correo: "empresa@example.test", rol: RolUsuario.EMPRESA, estadoCuenta: "ACTIVA" as const, deletedAt: null, verifiedAt: new Date(),
        empresa: { id: 4, usuarioId: 7, estatus_verificacion: EstatusEmpresa.APROBADA }, estudiante: null, admin: null,
    };
    vacante = {
        id: 5, empresaId: 4, titulo: "Desarrollo", estatus: EstatusVacante.ABIERTA, procesoConcluidoAt: null,
        createdAt: new Date("2026-01-01T12:00:00Z"), empresa: { usuarioId: 7 },
        postulaciones: [{
            id: 10, estatus: "ENVIADA", version: 7, createdAt: new Date("2026-01-01T12:00:00Z"),
            editableHasta: new Date("2026-01-01T12:05:00Z"), primeraVistaAt: null, cv_url_snapshot: "/cv.pdf",
            perfil_snapshot: null, estudiante: { id: 3, nombre: "Ana", apellidoPaterno: "Perez", matricula: "123" },
        }],
    };
    mocks.session.mockResolvedValue({ userId: 7 });
    mocks.usuario.mockImplementation(async () => cuenta);
    mocks.vacante.mockImplementation(async () => vacante);
    mocks.decode.mockReturnValue(5);
    mocks.tabla.mockReturnValue(null);
});

describe("CandidatosVacantePage", () => {
    it("rechaza hash invalido antes de autenticar", async () => {
        mocks.decode.mockReturnValue(null);
        await expect(htmlPagina()).rejects.toThrow("NOT_FOUND");
        expect(mocks.session).not.toHaveBeenCalled();
        expect(mocks.vacante).not.toHaveBeenCalled();
    });

    it.each(["sin sesion", "inactiva", "eliminada", "sin verificar", "otro rol"])("rechaza cuenta %s antes de leer candidatos", async (caso) => {
        if (caso === "sin sesion") mocks.session.mockResolvedValue(null);
        if (caso === "inactiva") cuenta.estadoCuenta = "DESACTIVADA";
        if (caso === "eliminada") { cuenta.deletedAt = new Date(); cuenta.estadoCuenta = "BAJA_SOLICITADA"; }
        if (caso === "sin verificar") { cuenta.verifiedAt = null; cuenta.estadoCuenta = "PENDIENTE"; }
        if (caso === "otro rol") cuenta.rol = RolUsuario.ESTUDIANTE;
        await expect(htmlPagina()).rejects.toThrow("REDIRECT:/login");
        expect(mocks.vacante).not.toHaveBeenCalled();
    });

    it("exige entidad empresarial propia antes de leer", async () => {
        if (!cuenta.empresa) throw new Error("Fixture sin empresa");
        cuenta.empresa.usuarioId = 99;
        await expect(htmlPagina()).rejects.toThrow("NOT_FOUND");
        expect(mocks.vacante).not.toHaveBeenCalled();
    });

    it.each(["empresa", "usuario"])("comprueba propiedad independiente de %s", async (campo) => {
        if (campo === "empresa") vacante.empresaId = 99;
        else vacante.empresa.usuarioId = 99;
        await expect(htmlPagina()).rejects.toThrow("NOT_FOUND");
        expect(mocks.tabla).not.toHaveBeenCalled();
    });

    it.each([EstatusVacante.ABIERTA, EstatusVacante.PAUSADA, EstatusVacante.VENCIDA, EstatusVacante.CERRADA])("permite decidir con recepcion %s sin conclusion", async (estatus) => {
        vacante.estatus = estatus;
        expect(await htmlPagina()).toContain("Desarrollo");
        expect(mocks.tabla.mock.calls[0][0]).toMatchObject({ puedeDecidir: true, candidatos: vacante.postulaciones });
        expect(mocks.usuario.mock.calls[0][0].select).not.toHaveProperty("password_hash");
    });

    it.each([EstatusEmpresa.PENDIENTE, EstatusEmpresa.SUSPENDIDA, EstatusEmpresa.RECHAZADA])("preserva lectura propia para empresa %s sin decisiones", async (estatus) => {
        if (!cuenta.empresa) throw new Error("Fixture sin empresa");
        cuenta.empresa.estatus_verificacion = estatus;
        expect(await htmlPagina()).toContain("Desarrollo");
        expect(mocks.tabla.mock.calls[0][0].puedeDecidir).toBe(false);
    });

    it("deriva permiso de conclusion y aprobacion frescas en cada lectura", async () => {
        await htmlPagina();
        expect(mocks.tabla.mock.calls[0][0].puedeDecidir).toBe(true);
        vacante.procesoConcluidoAt = new Date();
        await htmlPagina();
        expect(mocks.tabla.mock.calls[1][0].puedeDecidir).toBe(false);
        vacante.procesoConcluidoAt = null;
        if (!cuenta.empresa) throw new Error("Fixture sin empresa");
        cuenta.empresa.estatus_verificacion = EstatusEmpresa.SUSPENDIDA;
        await htmlPagina();
        expect(mocks.tabla.mock.calls[2][0].puedeDecidir).toBe(false);
    });

    it("preserva filtro de gracia y canceladas", async () => {
        const candidato = vacante.postulaciones[0];
        vacante.postulaciones.push({ ...candidato, id: 11, estatus: "CANCELADA" });
        vacante.postulaciones.push({ ...candidato, id: 12, editableHasta: new Date(Date.now() + 60000) });
        await htmlPagina();
        expect(mocks.tabla.mock.calls[0][0].candidatos).toEqual([candidato]);
    });
});
