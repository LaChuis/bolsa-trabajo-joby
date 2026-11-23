// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ push: vi.fn(), leida: vi.fn(), todas: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/actions/notificaciones", () => ({
    marcarNotificacionLeidaAction: mocks.leida, marcarTodasNotificacionesLeidasAction: mocks.todas,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CampanaNotificaciones from "./CampanaNotificaciones";

function bandeja(cuerpo: Record<string, unknown>) {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, revision: "1", noLeidas: 0, recientes: [], ...cuerpo }) })));
}

const aviso = (cambios: Record<string, unknown> = {}) => ({
    id: 5, tipo: "GENERAL", titulo: "Consulta de soporte (EMPRESA)", mensaje: "Necesito ayuda", enlace: "mailto:ana@example.test",
    datos: null, leidaAt: null, createdAt: "2026-11-22T15:00:00.000Z", actor: null, ...cambios,
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.leida.mockResolvedValue({ ok: true });
});
afterEach(() => { vi.unstubAllGlobals(); });

async function abrir() {
    const boton = await screen.findByRole("button", { name: "Notificaciones" });
    fireEvent.click(boton);
}

describe("Campana (RN-NOT-08, KAN-43)", () => {
    it("RN-NOT-02 la empresa ve sus postulaciones sin abrir por vacante y el contador las suma a los avisos (DEC-068)", async () => {
        bandeja({ noLeidas: 1, recientes: [aviso({ enlace: "/empresa/inicio", titulo: "¡Tu empresa ha sido verificada!" })],
            postulacionesNuevas: { total: 4, totalVacantes: 2, vacantes: [
                { titulo: "Diseñador", total: 3, enlace: "/empresa/candidatos/aaa111" },
                { titulo: "Chef", total: 1, enlace: "/empresa/candidatos/bbb222" },
            ] } });
        render(<CampanaNotificaciones rutaTodas="/empresa/notificaciones" />);
        await waitFor(() => expect(screen.getByText("5")).toBeInTheDocument());

        await abrir();
        expect(await screen.findByText("«Diseñador»")).toBeInTheDocument();
        expect(screen.getByText("3 postulaciones nuevas sin abrir")).toBeInTheDocument();
        expect(screen.getByText("1 postulación nueva sin abrir")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Ver todas las notificaciones" })).toHaveAttribute("href", "/empresa/notificaciones");

        fireEvent.click(screen.getByText("«Chef»"));
        expect(mocks.push).toHaveBeenCalledWith("/empresa/candidatos/bbb222");
    });

    it("RN-NOT-08 con más de 5 vacantes, la campana dice cuántas más hay y lleva a «Ver todas»", async () => {
        bandeja({ postulacionesNuevas: { total: 7, totalVacantes: 7, vacantes: Array.from({ length: 5 }, (_, i) => (
            { titulo: `Vacante ${i + 1}`, total: 1, enlace: `/empresa/candidatos/v${i + 1}` })) } });
        render(<CampanaNotificaciones rutaTodas="/empresa/notificaciones" />);
        await abrir();
        fireEvent.click(await screen.findByText("y 2 vacantes más con postulaciones sin abrir"));
        expect(mocks.push).toHaveBeenCalledWith("/empresa/notificaciones");
    });

    it("RN-NOT-08 el estudiante sigue yendo a /notificaciones", async () => {
        bandeja({});
        render(<CampanaNotificaciones />);
        await abrir();
        expect(await screen.findByRole("link", { name: "Ver todas las notificaciones" })).toHaveAttribute("href", "/notificaciones");
        expect(screen.getByText("Sin notificaciones por ahora")).toBeInTheDocument();
    });

    it("RN-NOT-08 el admin abre una consulta de soporte (mailto:) con el navegador, no con el router", async () => {
        const assign = vi.fn();
        vi.stubGlobal("location", { ...window.location, assign });
        bandeja({ noLeidas: 1, recientes: [aviso()] });
        render(<CampanaNotificaciones rutaTodas="/admin/notificaciones" />);
        await abrir();
        fireEvent.click(await screen.findByText("Consulta de soporte (EMPRESA)"));
        await waitFor(() => expect(assign).toHaveBeenCalledWith("mailto:ana@example.test"));
        expect(mocks.push).not.toHaveBeenCalled();
        expect(mocks.leida).toHaveBeenCalledWith(5);
    });
});
