// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/actions/comunidad/publicaciones", () => ({
    establecerReaccionAction: vi.fn(), retirarPublicacionAction: vi.fn(), compartirPublicacionAction: vi.fn(),
}));
vi.mock("./ModalReportar", () => ({ default: () => null }));
vi.mock("./SeccionComentarios", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import PublicacionCard from "./PublicacionCard";

const base = {
    id: 1, contenido: "Hola comunidad", audiencia: "PUBLICA", createdAt: new Date("2026-11-19T15:00:00.000Z"),
    vacante: null, conteoLikes: 0, dioLike: false, esMio: false,
};
const autor = { id: 3, nombre: "Ana", apellidoPaterno: "Paz", foto_perfil_url: null, carrera: { nombre: "TI" } };
const empresa = (estatus_verificacion: string) => ({ id: 4, nombre_comercial: "Hotel Caribe", logo_url: null, estatus_verificacion });

describe("PublicacionCard", () => {
    it("RN-GEN-03 (HZ-76) el nombre del estudiante lleva a su perfil con el enlace firmado", () => {
        render(<PublicacionCard publicacion={{ ...base, autorEstudiante: { ...autor, enlacePerfil: "3-AbCdEfGhIjKlMnOpQrStUv" } }} />);

        expect(screen.getByRole("link", { name: "Ana Paz" })).toHaveAttribute("href", "/p/3-AbCdEfGhIjKlMnOpQrStUv");
    });

    it("RN-GEN-03 si el estudiante no compartió su perfil, su nombre no es un enlace", () => {
        render(<PublicacionCard publicacion={{ ...base, autorEstudiante: { ...autor, enlacePerfil: null } }} />);

        expect(screen.getByText("Ana Paz")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Ana Paz" })).not.toBeInTheDocument();
    });

    it("RN-EMP-14 en solo lectura (vista previa) no se reporta ni se comparte", () => {
        const { rerender } = render(<PublicacionCard publicacion={{ ...base, empresa: empresa("PENDIENTE") }} />);
        expect(screen.getByRole("button", { name: /Compartir/ })).toBeInTheDocument();

        rerender(<PublicacionCard publicacion={{ ...base, empresa: empresa("PENDIENTE") }} soloLectura />);
        expect(screen.queryByRole("button", { name: /Compartir/ })).not.toBeInTheDocument();
    });

    it("RN-EMP-14 (HZ-46) «Validada» solo aparece si la empresa está aprobada, y ya no hay subtítulo «Empresa Validada»", () => {
        const { rerender } = render(<PublicacionCard publicacion={{ ...base, empresa: empresa("APROBADA") }} />);
        expect(screen.getByText("Validada")).toBeInTheDocument();

        rerender(<PublicacionCard publicacion={{ ...base, empresa: empresa("PENDIENTE") }} />);
        expect(screen.queryByText("Validada")).not.toBeInTheDocument();
        expect(screen.queryByText("Empresa Validada")).not.toBeInTheDocument();
    });
});
