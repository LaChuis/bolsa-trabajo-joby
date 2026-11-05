// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EstatusEmpresa, type Empresa } from "@prisma/client";

vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((ruta: string): never => { throw new Error(ruta); }) }));
vi.mock("@/actions/perfilEmpresa", () => ({
    actualizarLogoEmpresa: vi.fn(), eliminarLogoEmpresa: vi.fn(),
    actualizarBannerEmpresa: vi.fn(), eliminarBannerEmpresa: vi.fn(),
}));

import PerfilEmpresaPage from "./page";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";

const empresa: Empresa = {
    id: 1, usuarioId: 7, nombre_comercial: "Empresa de prueba",
    descripcion: null, logo_url: "data:image/png;base64,bG9nbw==", banner_url: "data:image/png;base64,YmFubmVy",
    sitio_web: null, enlaces: null, razon_social: null, rfc: null,
    estado: "Quintana Roo", municipio: "Chetumal",
    nombre: "Ana", apellidoPaterno: "Perez", apellidoMaterno: null,
    cargo_contacto: "Reclutadora", telefono_contacto: null,
    contactoAutorizado: true, contactoAutorizadoAt: new Date("2026-09-01"),
    fotos_empresa: [], estatus_verificacion: "SIN_ENVIAR", motivo_rechazo: null,
    createdAt: new Date("2026-09-01"), updatedAt: new Date("2026-09-01"),
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe("PerfilEmpresaPage", () => {
    it.each([
        [EstatusEmpresa.SIN_ENVIAR, true],
        [EstatusEmpresa.PENDIENTE, true],
        [EstatusEmpresa.REQUIERE_CAMBIOS, true],
        [EstatusEmpresa.APROBADA, false],
        [EstatusEmpresa.RECHAZADA, false],
        [EstatusEmpresa.SUSPENDIDA, false],
    ])("alinea todos los enlaces de edicion y medios para %s", async (estatus, editable) => {
        vi.mocked(getUsuarioAutenticado).mockResolvedValue({
            id: 7, correo: "empresa@example.test", rol: "EMPRESA", estadoCuenta: "ACTIVA" as const,
            deletedAt: null, verifiedAt: new Date("2026-09-01"),
            empresa: { ...empresa, estatus_verificacion: estatus },
            estudiante: null, admin: null,
        });

        const { container } = render(await PerfilEmpresaPage());
        const enlacesEdicion = screen.getAllByRole("link").filter(
            enlace => enlace.getAttribute("href")?.startsWith("/empresa/perfil-empresa/editar/"),
        );

        expect(enlacesEdicion).toHaveLength(editable ? 5 : 0);
        expect(container.querySelectorAll('input[type="file"]')).toHaveLength(editable ? 2 : 0);
        expect(screen.getByRole("link", { name: "Volver a inicio" })).toBeInTheDocument();
        if (!editable) expect(screen.getByText(/Perfil en modo de solo lectura/)).toBeInTheDocument();
        expect(getUsuarioAutenticado).toHaveBeenCalledWith({
            rolesPermitidos: ["EMPRESA"], incluirDetalles: false, exigirVerificado: false,
        });
    });

    it("rechaza un usuario no autorizado sin depender del layout", async () => {
        vi.mocked(getUsuarioAutenticado).mockResolvedValue(null);
        await expect(PerfilEmpresaPage()).rejects.toThrow("/login?tipo=empresa");
    });

    it("dirige a OTP antes de mostrar datos de un correo no verificado", async () => {
        vi.mocked(getUsuarioAutenticado).mockResolvedValue({
            id: 7, correo: "empresa+otp@example.test", rol: "EMPRESA", estadoCuenta: "PENDIENTE" as const,
            deletedAt: null, verifiedAt: null, empresa, estudiante: null, admin: null,
        });
        await expect(PerfilEmpresaPage()).rejects.toThrow(/^\/verificar-correo$/);
    });
});
