// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fijar: vi.fn(), push: vi.fn(), toast: vi.fn() }));

vi.mock("@/actions/intentPostulacion", () => ({ fijarRegresoAVacanteAction: mocks.fijar }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("sonner", () => ({ toast: { success: mocks.toast } }));

import AvisoVacantePendienteCliente, { AVISO_REGRESO_A_VACANTE } from "./AvisoVacantePendienteCliente";

const VACANTE = "/perfil-publico-empresa/abc?vacante=xyz";
const props = { titulo: "Prácticas de desarrollo", empresa: "Soluciones del Caribe", destino: VACANTE };

describe("aviso de la vacante guardada en el perfil (RN-CTA-16)", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.fijar.mockResolvedValue({ success: true, destino: VACANTE });
    });

    it("RN-CTA-16 nombra la vacante y promete regresarlo cuando el perfil tenga lo necesario", async () => {
        render(<AvisoVacantePendienteCliente {...props} listo={false} regresoPendiente={false} />);
        expect(screen.getByText("Completa tu perfil para postularte a «Prácticas de desarrollo»")).toBeInTheDocument();
        await waitFor(() => expect(mocks.fijar).toHaveBeenCalledWith(true));
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it("RN-CTA-16 en cuanto el perfil tiene lo necesario, lo regresa a la vacante una sola vez", async () => {
        const { rerender } = render(<AvisoVacantePendienteCliente {...props} listo={false} regresoPendiente />);
        expect(mocks.push).not.toHaveBeenCalled();
        rerender(<AvisoVacantePendienteCliente {...props} listo regresoPendiente />);
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(VACANTE));
        expect(mocks.fijar).toHaveBeenCalledWith(false);
        expect(mocks.toast).toHaveBeenCalledWith(AVISO_REGRESO_A_VACANTE);
        rerender(<AvisoVacantePendienteCliente {...props} listo regresoPendiente />);
        expect(mocks.push).toHaveBeenCalledTimes(1);
    });

    it("RN-CTA-16 si entró a su perfil por su cuenta con el perfil listo, no lo saca: le ofrece ir a la vacante", () => {
        render(<AvisoVacantePendienteCliente {...props} listo regresoPendiente={false} />);
        expect(screen.getByRole("link", { name: /ir a la vacante/i })).toHaveAttribute("href", VACANTE);
        expect(mocks.push).not.toHaveBeenCalled();
        expect(mocks.fijar).not.toHaveBeenCalled();
    });
});
