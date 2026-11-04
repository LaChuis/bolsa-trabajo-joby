// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ iniciarIntencion: vi.fn() }));

vi.mock("@/actions/intentPostulacion", () => ({ iniciarIntencionPostularAction: mocks.iniciarIntencion }));
vi.mock("./ModalPostulacion", () => ({ default: () => <div>Formulario de postulación</div> }));
vi.mock("./LoginModal", () => ({ default: () => <div>Inicio de sesión</div> }));
vi.mock("./ProfileWarningModal", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import PostularButton from "./PostularButton";

const props = { vacanteId: 3, vacanteTitulo: "Prácticas", empresaNombre: "Empresa", tieneCVPerfil: true };

describe("PostularButton", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("RN-VAC-04 si la vacante ya no recibe postulaciones, el botón está desactivado y no abre el formulario", () => {
        render(<PostularButton {...props} recibePostulaciones={false} autoAbrirModal />);
        const boton = screen.getByRole("button", { name: /ya no recibe postulaciones/i });
        expect(boton).toBeDisabled();
        fireEvent.click(boton);
        expect(screen.queryByText("Formulario de postulación")).not.toBeInTheDocument();
    });

    it("RN-VAC-04 sin sesión tampoco ofrece iniciar sesión para una vacante cerrada", () => {
        render(<PostularButton {...props} recibePostulaciones={false} isLoggedIn={false} />);
        expect(screen.queryByRole("button", { name: /iniciar sesión/i })).not.toBeInTheDocument();
        expect(mocks.iniciarIntencion).not.toHaveBeenCalled();
    });

    it("si ya postuló, sigue mostrando la solicitud enviada", () => {
        render(<PostularButton {...props} recibePostulaciones={false} yaPostulado />);
        expect(screen.getByRole("button", { name: /solicitud enviada/i })).toBeDisabled();
    });

    it("dentro de la fecha límite abre el formulario", () => {
        render(<PostularButton {...props} />);
        fireEvent.click(screen.getByRole("button", { name: /enviar mi postulación/i }));
        expect(screen.getByText("Formulario de postulación")).toBeInTheDocument();
    });
});
