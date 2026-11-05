// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ iniciarIntencion: vi.fn(), push: vi.fn() }));

vi.mock("@/actions/intentPostulacion", () => ({ iniciarIntencionPostularAction: mocks.iniciarIntencion }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

import ProfileWarningModal from "./ProfileWarningModal";

describe("ProfileWarningModal", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.iniciarIntencion.mockResolvedValue({ success: true, vacanteId: 3 });
    });

    it("RN-CTA-16 \"Completar mi Perfil\" guarda la vacante para regresar a ella al terminar (HZ-39)", async () => {
        const vacante = "/perfil-publico-empresa/abc?vacante=xyz";
        render(<ProfileWarningModal vacanteId={3} redirect={vacante} onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /completar mi perfil/i }));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/perfil"));
        expect(mocks.iniciarIntencion).toHaveBeenCalledWith({ vacanteId: 3, redirect: vacante, regresarAlCompletar: true });
    });

    it("RN-CTA-16 si no se pudo guardar la vacante, igual lleva a completar el perfil", async () => {
        mocks.iniciarIntencion.mockRejectedValue(new Error("sin red"));
        render(<ProfileWarningModal vacanteId={3} redirect="/v/abc" onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /completar mi perfil/i }));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/perfil"));
    });
});
