// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/image", () => ({ default: () => null }));
// El contador real anima con IntersectionObserver, que jsdom no trae: aquí muestra la cifra final
vi.mock("@/components/AnimatedCounter", () => ({
    AnimatedCounter: ({ target, suffix = "" }: { target: number; suffix?: string }) => <span>{`${target}${suffix}`}</span>,
}));

import LandingClient from "./LandingClient";

describe("portada", () => {
    it("DEC-086 (HZ-82, HZ-114) no muestra cifras inventadas ni promesas que Joby no cumple", () => {
        const { container } = render(<LandingClient />);
        const texto = container.textContent ?? "";

        for (const frase of [
            "1,200", "Convenio institucional", "Estadía garantizada", "más grande del estado", "servicio social",
            "nsignia", "Ley Federal", "expediente oficial", "aprender",
        ]) {
            expect(texto).not.toContain(frase);
        }
    });

    it("DEC-086 muestra datos generales ciertos: +4 carreras, 3 tipos de vacante, 3 modalidades y 100 % de empresas revisadas", () => {
        render(<LandingClient />);

        expect(screen.getByText("Carreras", { selector: "span" }).previousElementSibling).toHaveTextContent("+4");
        expect(screen.getByText("Tipos de vacante", { selector: "span" }).previousElementSibling).toHaveTextContent("3");
        expect(screen.getByText("Modalidades de trabajo", { selector: "span" }).previousElementSibling).toHaveTextContent("3");
        expect(screen.getByText("Empresas revisadas por la UT", { selector: "span" }).previousElementSibling).toHaveTextContent("100%");
    });

    it("las carreras buscan una palabra que aparece en las vacantes, no el nombre completo", () => {
        render(<LandingClient />);

        fireEvent.click(screen.getByRole("button", { name: "Desarrollo y Gestión de Software" }));
        expect(push).toHaveBeenLastCalledWith("/vacantes?q=Software");
        fireEvent.click(screen.getByRole("button", { name: "Ing. de Software" }));
        expect(push).toHaveBeenLastCalledWith("/vacantes?q=Software");
        fireEvent.click(screen.getByRole("button", { name: "Lic. en Negocios" }));
        expect(push).toHaveBeenLastCalledWith("/vacantes?q=Mercadotecnia");
    });

    it("la tarjeta de privacidad lleva al aviso de privacidad", () => {
        render(<LandingClient />);

        expect(screen.getByRole("link", { name: /Lee el aviso de privacidad/ })).toHaveAttribute("href", "/aviso-de-privacidad");
    });
});
