// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ modal: vi.fn<(props: Record<string, unknown>) => null>() }));

vi.mock("@/actions/postulaciones", () => ({
    cancelarPostulacionAction: vi.fn(), reactivarPostulacionAction: vi.fn(),
    confirmarOfertaPlazaAction: vi.fn(), declinarOfertaPlazaAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/components/ModalPostulacion", () => ({ default: mocks.modal }));
vi.mock("@/components/ModalDetalleSnapshot", () => ({ default: () => null }));
vi.mock("@/components/ModalDetalleVacante", () => ({ default: () => null }));

import PostulacionCard from "./PostulacionCard";

function postulacion(tipo_contrato: string) {
    const ahora = Date.now();
    return {
        id: 5, vacanteId: 3, estatus: "ENVIADA", motivoResolucion: null,
        createdAt: new Date(ahora - 60_000), editableHasta: new Date(ahora + 4 * 60_000),
        asignacionPlaza: null, solicitudesContacto: [], eventos: [],
        vacante: { id: 3, titulo: "Estadía en soporte", tipo_contrato, estatus: "ABIERTA", empresa: { nombre_comercial: "Empresa Uno", logo_url: null } },
    };
}

describe("PostulacionCard: editar dentro de la gracia (RN-POS-16, HZ-85)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.modal.mockReturnValue(null);
    });

    it.each(["ESTADIA", "TIEMPO_COMPLETO"])("RN-POS-16 al editar, el modal recibe el tipo de contrato de la vacante (%s)", (tipo) => {
        render(<PostulacionCard postulacion={postulacion(tipo)} />);
        fireEvent.click(screen.getByRole("button", { name: "Editar Postulación" }));
        expect(mocks.modal.mock.calls.at(-1)?.[0]).toMatchObject({ isEdit: true, tipoContrato: tipo, vacanteId: 3 });
    });
});
