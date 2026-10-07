// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusPostulacion } from "@prisma/client";

vi.mock("@/actions/postulaciones", () => ({ cambiarEstatusPostulacionAction: vi.fn() }));
vi.mock("@/hooks/useScrollLock", () => ({ useScrollLock: () => {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ModalCambiarEstatusCandidato from "./ModalCambiarEstatusCandidato";

const base = {
    postulacionId: 10,
    nombreCandidato: "Candidato",
    versionActual: 7,
    onClose: () => {},
    onSuccess: () => {},
};

beforeEach(() => vi.resetAllMocks());

describe("ModalCambiarEstatusCandidato", () => {
    it("ofrece las tres decisiones desde ENVIADA con revision por defecto", () => {
        render(<ModalCambiarEstatusCandidato {...base} estatusActual={EstatusPostulacion.ENVIADA} />);
        expect(screen.getByRole("button", { name: "En Revisión" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Seleccionar" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Rechazar" })).toBeInTheDocument();
    });

    it("muestra solo seleccion y rechazo desde EN_REVISION", () => {
        render(<ModalCambiarEstatusCandidato {...base} estatusActual={EstatusPostulacion.EN_REVISION} />);
        expect(screen.queryByRole("button", { name: "En Revisión" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Seleccionar" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Rechazar" })).toBeInTheDocument();
    });

    it("no muestra VISTA ni retrocesos como opcion", () => {
        render(<ModalCambiarEstatusCandidato {...base} estatusActual={EstatusPostulacion.VISTA} />);
        const botones = screen.getAllByRole("button").map((boton) => boton.textContent);
        expect(botones.join(" ")).not.toContain("Vista");
    });

    it("envia la decision elegida con la version vigente", async () => {
        const { cambiarEstatusPostulacionAction } = await import("@/actions/postulaciones");
        const { toast } = await import("sonner");
        vi.mocked(cambiarEstatusPostulacionAction).mockResolvedValue({ success: true, message: "Listo" });
        render(<ModalCambiarEstatusCandidato {...base} estatusActual={EstatusPostulacion.VISTA} />);
        fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
        fireEvent.click(screen.getByRole("button", { name: "Confirmar Decisión" }));
        await waitFor(() =>
            expect(cambiarEstatusPostulacionAction).toHaveBeenCalledWith({
                postulacionId: 10,
                nuevoEstatus: EstatusPostulacion.RECHAZADA,
                mensajePublico: undefined,
                notaInterna: undefined,
                versionEsperada: 7,
            }),
        );
        expect(vi.mocked(toast.success)).toHaveBeenCalledWith("Listo");
    });
});
