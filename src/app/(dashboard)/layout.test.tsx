import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    sesion: vi.fn(), estudiante: vi.fn(), usuario: vi.fn(),
    redirect: vi.fn((ruta: string) => { throw new Error(`NEXT_REDIRECT:${ruta}`); }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/session", () => ({ getSession: mocks.sesion }));
vi.mock("@/lib/syncPerfilEstudiante", () => ({ obtenerEstudianteYSincronizarHito: mocks.estudiante }));
vi.mock("@/lib/auth/requireUser", () => ({ getUsuarioAutenticado: mocks.usuario }));
vi.mock("@/actions/chat/mensajes", () => ({ obtenerConversacionesBandejaAction: async () => [] }));
vi.mock("@/actions/chat/solicitudes", () => ({ obtenerSolicitudesContactoAction: async () => ({ recibidas: [], enviadas: [] }) }));
vi.mock("@/actions/comunidad/helpers", () => ({ obtenerOCrearPerfilComunidad: vi.fn() }));
vi.mock("@/components/DashboardShell", () => ({ default: () => null }));
vi.mock("@/components/providers/ThemeProvider", () => ({ ThemeProvider: () => null }));
vi.mock("@/components/notificaciones/NotificacionesListener", () => ({ default: () => null }));

import DashboardLayout from "./layout";

beforeEach(() => {
    vi.clearAllMocks();
    mocks.sesion.mockResolvedValue({ userId: 7 });
    mocks.estudiante.mockResolvedValue(null);
});

describe("panel del estudiante con otra cuenta (HZ-72, KAN-43)", () => {
    it.each([["EMPRESA", "/empresa/inicio"], ["ADMIN", "/admin"]])(
        "HZ-72 una cuenta %s que abre /notificaciones va a su panel, no a «Error cargando perfil»",
        async (rol, destino) => {
            mocks.usuario.mockResolvedValue({ id: 7, rol });
            await expect(DashboardLayout({ children: null })).rejects.toThrow(`NEXT_REDIRECT:${destino}`);
        },
    );
});
