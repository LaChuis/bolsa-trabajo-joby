// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VacanteItemConPostulaciones } from "@/actions/vacantes";

const mocks = vi.hoisted(() => ({
    cambiar: vi.fn(),
    cerrar: vi.fn(),
    concluir: vi.fn(),
    eliminar: vi.fn(),
    onClose: vi.fn(),
    onUpdate: vi.fn(),
    onExtender: vi.fn(),
}));

vi.mock("@/actions/vacantes", () => ({
    cambiarEstatusVacanteAction: mocks.cambiar,
    cerrarVacanteAction: mocks.cerrar,
    concluirSeleccionVacanteAction: mocks.concluir,
    eliminarVacanteAction: mocks.eliminar,
}));
vi.mock("@/components/CompartirVacanteModal", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import DetalleVacanteModal from "./DetalleVacanteModal";

const vacante: VacanteItemConPostulaciones = {
    id: 10,
    empresaId: 2,
    titulo: "Desarrollador de software",
    descripcion: "Desarrollo de aplicaciones web para la empresa.",
    tipo_contrato: "TIEMPO_COMPLETO",
    modalidad: "PRESENCIAL",
    estado: "Quintana Roo",
    municipio: "Chetumal",
    horario: "09:00 - 17:00",
    habilidades_req: ["React"],
    idiomas_req: ["Ingles"],
    sueldo_min: 10000,
    sueldo_max: 15000,
    estatus: "ABIERTA",
    fecha_limite: new Date("2026-11-01T12:00:00Z"),
    cerrada_en: null,
    numPosiciones: 1,
    procesoConcluidoAt: null,
    causaConclusion: null,
    createdAt: new Date("2026-10-01T12:00:00Z"),
    _count: { postulaciones: 0 },
};
const callbacks = { onClose: mocks.onClose, onUpdate: mocks.onUpdate, onExtender: mocks.onExtender };
const estatus: VacanteItemConPostulaciones["estatus"][] = ["ABIERTA", "PAUSADA", "VENCIDA", "CERRADA"];

beforeEach(() => {
    vi.resetAllMocks();
    mocks.cambiar.mockResolvedValue({ success: true, message: "Actualizada" });
    mocks.cerrar.mockResolvedValue({ success: true, message: "Cerrada" });
    mocks.concluir.mockResolvedValue({ success: true, message: "Concluida" });
    mocks.eliminar.mockResolvedValue({ success: true, message: "Eliminada" });
});

describe("DetalleVacanteModal", () => {
    it.each(estatus)("conserva los controles de una vacante %s sin conclusion", (estado) => {
        render(<DetalleVacanteModal vacante={{ ...vacante, estatus: estado }} {...callbacks} />);
        expect(screen.queryByRole("button", { name: "Pausar" }) !== null).toBe(estado === "ABIERTA");
        expect(screen.queryByRole("button", { name: "Reactivar" }) !== null).toBe(estado === "PAUSADA");
        expect(screen.queryByRole("button", { name: "Extender convocatoria" }) !== null).toBe(estado === "VENCIDA");
        expect(screen.queryByRole("button", { name: "Eliminar Vacante" }) !== null).toBe(estado !== "CERRADA");
        expect(screen.queryByRole("button", { name: "Cerrar recepción" }) !== null).toBe(estado !== "CERRADA");
        expect(screen.getByRole("button", { name: "Concluir selección" })).toBeEnabled();
    });

    it.each(estatus)("bloquea cambios y borrado con conclusion formal aunque el estatus sea %s", (estado) => {
        render(<DetalleVacanteModal vacante={{ ...vacante, estatus: estado, procesoConcluidoAt: new Date() }} {...callbacks} />);
        for (const name of ["Pausar", "Reactivar", "Extender convocatoria", "Eliminar Vacante", "Cerrar recepción", "Confirmar cierre de recepción", "Concluir selección"]) {
            expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
        }
        expect(screen.getByRole("button", { name: "Código QR" })).toBeEnabled();
        expect(mocks.cambiar).not.toHaveBeenCalled();
        expect(mocks.cerrar).not.toHaveBeenCalled();
        expect(mocks.eliminar).not.toHaveBeenCalled();
        expect(mocks.onExtender).not.toHaveBeenCalled();
    });

    it.each([
        [{ sueldo_min: 10000, sueldo_max: null }, /Desde \$10[.,]000/],
        [{ sueldo_min: null, sueldo_max: 15000 }, /Hasta \$15[.,]000/],
        [{ sueldo_min: 10000, sueldo_max: 15000 }, /\$10[.,]000 - \$15[.,]000/],
    ])("muestra sueldos parciales como Desde o Hasta %j", (sueldo, texto) => {
        render(<DetalleVacanteModal vacante={{ ...vacante, ...sueldo }} {...callbacks} />);
        expect(screen.getByText(texto)).toBeInTheDocument();
    });

    it("muestra aviso cuando no hay sueldo", () => {
        render(<DetalleVacanteModal vacante={{ ...vacante, sueldo_min: null, sueldo_max: null }} {...callbacks} />);
        expect(screen.getByText("Sueldo no mostrado")).toBeInTheDocument();
    });

    it.each([
        { _count: { postulaciones: 1 } },
        { causaConclusion: "CANCELADA_EMPRESA" },
        { cerrada_en: new Date("2026-10-02T12:00:00Z") },
    ])("oculta borrado cuando hay historial visible %j", (historial) => {
        render(<DetalleVacanteModal vacante={{ ...vacante, ...historial }} {...callbacks} />);
        expect(screen.queryByRole("button", { name: "Eliminar Vacante" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Pausar" })).toBeEnabled();
    });

    it("retira ambas confirmaciones si las props pasan a concluida sin despachar acciones", () => {
        const { rerender } = render(<DetalleVacanteModal vacante={vacante} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Eliminar Vacante" }));
        fireEvent.click(screen.getByRole("button", { name: "Cerrar recepción" }));
        expect(screen.getByRole("button", { name: "SÍ, BORRAR" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Confirmar cierre de recepción" })).toBeInTheDocument();

        rerender(<DetalleVacanteModal vacante={{ ...vacante, procesoConcluidoAt: new Date() }} {...callbacks} />);
        expect(screen.queryByText("¿CONFIRMAS ELIMINAR?")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "SÍ, BORRAR" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Confirmar cierre de recepción" })).not.toBeInTheDocument();
        expect(mocks.cambiar).not.toHaveBeenCalled();
        expect(mocks.cerrar).not.toHaveBeenCalled();
        expect(mocks.eliminar).not.toHaveBeenCalled();
        expect(mocks.onExtender).not.toHaveBeenCalled();
    });

    it("retira la confirmacion de borrado si llegan postulaciones", () => {
        const { rerender } = render(<DetalleVacanteModal vacante={vacante} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Eliminar Vacante" }));
        rerender(<DetalleVacanteModal vacante={{ ...vacante, _count: { postulaciones: 1 } }} {...callbacks} />);
        expect(screen.queryByRole("button", { name: "SÍ, BORRAR" })).not.toBeInTheDocument();
        expect(mocks.eliminar).not.toHaveBeenCalled();
    });

    it("permite borrar una vacante abierta sin historial tras confirmar", async () => {
        render(<DetalleVacanteModal vacante={vacante} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Eliminar Vacante" }));
        fireEvent.click(screen.getByRole("button", { name: "SÍ, BORRAR" }));
        await waitFor(() => expect(mocks.onUpdate).toHaveBeenCalledOnce());
        expect(mocks.eliminar).toHaveBeenCalledExactlyOnceWith(vacante.id);
        expect(mocks.onClose).toHaveBeenCalledOnce();
    });

    it("cierra solo recepcion sin despachar conclusion", async () => {
        render(<DetalleVacanteModal vacante={vacante} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Cerrar recepción" }));
        fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre de recepción" }));
        await waitFor(() => expect(mocks.onUpdate).toHaveBeenCalledOnce());
        expect(mocks.cerrar).toHaveBeenCalledExactlyOnceWith(vacante.id);
        expect(mocks.concluir).not.toHaveBeenCalled();
    });

    it("concluye seleccion aun con recepcion cerrada y conserva el plazo de ofertas emitidas", async () => {
        render(<DetalleVacanteModal vacante={{ ...vacante, estatus: "CERRADA", cerrada_en: new Date() }} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Concluir selección" }));
        expect(screen.getByRole("alertdialog")).toHaveTextContent("Las ofertas ya emitidas siguen confirmables hasta su plazo original");
        expect(mocks.concluir).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Confirmar conclusión" }));
        await waitFor(() => expect(mocks.onUpdate).toHaveBeenCalledOnce());
        expect(mocks.concluir).toHaveBeenCalledExactlyOnceWith(vacante.id);
        expect(mocks.cerrar).not.toHaveBeenCalled();
    });

    it.each(["concluida", "sin permiso"])("retira la confirmacion de conclusion con props nuevas: %s", (caso) => {
        const { rerender } = render(<DetalleVacanteModal vacante={vacante} {...callbacks} />);
        fireEvent.click(screen.getByRole("button", { name: "Concluir selección" }));
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        rerender(<DetalleVacanteModal vacante={{ ...vacante, procesoConcluidoAt: caso === "concluida" ? new Date() : null }}
            puedeConcluir={caso !== "sin permiso"} {...callbacks} />);
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Concluir selección" })).not.toBeInTheDocument();
        expect(mocks.concluir).not.toHaveBeenCalled();
    });
});
