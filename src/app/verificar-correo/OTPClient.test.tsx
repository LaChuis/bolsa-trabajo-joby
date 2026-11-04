// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    preparar: vi.fn(),
    establecerCookie: vi.fn(),
    reenviar: vi.fn(),
    verificar: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/actions/auth", () => ({
    prepararModificacionCorreoAction: mocks.preparar,
    establecerCookieRegistroPendienteAction: mocks.establecerCookie,
    reenviarOTPAction: mocks.reenviar,
    verificarOTPAction: mocks.verificar,
}));

import OTPClient from "./OTPClient";

const BORRADOR = { correo: "rh@acme.com", nombre_comercial: "Acme" };

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.establecerCookie.mockResolvedValue({ success: true });
    mocks.preparar.mockResolvedValue({ success: true, rol: "EMPRESA" });
});

describe("Modificar correo (RN-CTA-06)", () => {
    it("RN-CTA-06 regresa al formulario sin borrar el registro anterior ni guardar correoAnterior", async () => {
        sessionStorage.setItem("registro_empresa_cache", JSON.stringify(BORRADOR));
        render(<OTPClient email="rh@acme.com" />);
        fireEvent.click(screen.getByRole("button", { name: /Modificar correo/ }));

        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/registro?tipo=empresa"));
        expect(mocks.preparar).toHaveBeenCalledWith("rh@acme.com");
        expect(JSON.parse(sessionStorage.getItem("registro_empresa_cache")!)).toEqual(BORRADOR);
    });
});
