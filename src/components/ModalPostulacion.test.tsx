// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/actions/postulaciones", () => ({ postularVacanteAction: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import ModalPostulacion from "./ModalPostulacion";

const props = { vacanteId: 3, vacanteTitulo: "Estadía en soporte", empresaNombre: "Empresa", tieneCVPerfil: true, onClose: vi.fn(), onSuccess: vi.fn() };

describe("ModalPostulacion (HZ-101)", () => {
    // jsdom no calcula tamaños: se revisa que el panel tenga alto máximo y que el formulario se desplace. El
    // tamaño real se revisa en el navegador con una ventana baja y con el ancho de un celular.
    it("HZ-101 en una vacante de estadía, el panel no pasa del alto de la pantalla y el formulario se desplaza", () => {
        render(<ModalPostulacion {...props} tipoContrato="ESTADIA" />);

        const panel = screen.getByRole("dialog", { name: /postularse a vacante/i });
        expect(panel).toHaveClass("max-h-full", "flex", "flex-col");
        const formulario = screen.getByRole("button", { name: /confirmar y enviar postulación/i }).closest("form");
        expect(formulario).toHaveClass("min-h-0", "overflow-y-auto");
        expect(panel).toContainElement(formulario);
        expect(screen.getByText(/vacante de estadía profesional/i)).toBeInTheDocument();
    });

    it("HZ-101 al editar desde «Mis postulaciones» usa el mismo panel desplazable", () => {
        render(<ModalPostulacion {...props} isEdit />);

        expect(screen.getByRole("dialog", { name: /editar postulación/i })).toHaveClass("max-h-full");
        expect(screen.getByRole("button", { name: /actualizar postulación/i }).closest("form")).toHaveClass("overflow-y-auto");
    });
});
