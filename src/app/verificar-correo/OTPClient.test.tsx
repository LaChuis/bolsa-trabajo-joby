// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    preparar: vi.fn(),
    reenviar: vi.fn(),
    verificar: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/actions/auth", () => ({
    prepararModificacionCorreoAction: mocks.preparar,
    reenviarOTPAction: mocks.reenviar,
    verificarOTPAction: mocks.verificar,
}));

import OTPClient from "./OTPClient";

const BORRADOR = { correo: "rh@acme.com", nombre_comercial: "Acme" };

function escribirCodigo(codigo: string) {
    const casillas = screen.getAllByRole("textbox");
    codigo.split("").forEach((digito, i) => fireEvent.change(casillas[i], { target: { value: digito } }));
    fireEvent.click(screen.getByRole("button", { name: /Verificar cuenta/ }));
}

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.preparar.mockResolvedValue({ success: true, rol: "EMPRESA" });
});

describe("Modificar correo (RN-CTA-06)", () => {
    it("RN-CTA-06 regresa al formulario sin borrar el registro anterior ni guardar correoAnterior", async () => {
        sessionStorage.setItem("registro_empresa_cache", JSON.stringify(BORRADOR));
        render(<OTPClient email="rh@acme.com" />);
        fireEvent.click(screen.getByRole("button", { name: /Modificar correo/ }));

        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/registro?tipo=empresa"));
        // HZ-94: la acción no recibe el correo; el rol sale del acceso al registro
        expect(mocks.preparar).toHaveBeenCalledWith();
        expect(JSON.parse(sessionStorage.getItem("registro_empresa_cache")!)).toEqual(BORRADOR);
    });
});

describe("pantalla del código (RN-CTA-04, RN-CTA-09, HZ-93)", () => {
    it("HZ-93 las acciones no reciben el correo que muestra la pantalla", async () => {
        mocks.verificar.mockResolvedValue({ success: true, rol: "ESTUDIANTE", redirect: null });
        render(<OTPClient email="ana@utchetumal.edu.mx" />);
        escribirCodigo("123456");
        await waitFor(() => expect(mocks.verificar).toHaveBeenCalledWith("123456"));
    });

    it("HZ-93 sin acceso al registro, manda a iniciar sesión", async () => {
        mocks.verificar.mockResolvedValue({ error: "Inicia sesión para terminar de verificar tu correo.", sinAcceso: true });
        render(<OTPClient email="ana@utchetumal.edu.mx" />);
        escribirCodigo("123456");
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login?aviso=verificar"));
    });

    it("RN-CTA-04 con el código agotado, limpia las casillas para escribir el nuevo", async () => {
        mocks.verificar.mockResolvedValue({ error: "El código dejó de servir después de 5 intentos. Pide uno nuevo.", agotado: true });
        render(<OTPClient email="ana@utchetumal.edu.mx" />);
        escribirCodigo("123456");
        await waitFor(() => expect(mocks.verificar).toHaveBeenCalled());
        await waitFor(() => expect((screen.getAllByRole("textbox")[0] as HTMLInputElement).value).toBe(""));
    });

    it.each([
        ["https://google.com", "/inicio"],
        ["//evil.example", "/inicio"],
        ["/v/abc123", "/v/abc123"],
    ])("RN-CTA-09 después de verificar, el redirect %s lleva a %s", async (redirect, destino) => {
        mocks.verificar.mockResolvedValue({ success: true, rol: "ESTUDIANTE", redirect: null });
        render(<OTPClient email="ana@utchetumal.edu.mx" redirect={redirect} />);
        escribirCodigo("123456");
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(destino));
    });

    it("RN-CTA-04 con los reenvíos agotados, bloquea el botón", async () => {
        mocks.reenviar.mockResolvedValue({ error: "Has excedido el número máximo…", bloqueado: true });
        render(<OTPClient email="ana@utchetumal.edu.mx" />);
        fireEvent.click(screen.getByRole("button", { name: /Reenviar código/ }));
        await waitFor(() => expect(screen.getByRole("button", { name: /Reenvíos bloqueados/ })).toBeDisabled());
        expect(mocks.reenviar).toHaveBeenCalledWith();
    });
});
