// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EstatusEmpresa, EstatusVacante } from "@prisma/client";
import type { VacanteEmpresaDTO } from "@/lib/vacanteEmpresa";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/lib/utils/hash", () => ({ encodeId: (id: number) => `hash-${id}` }));
vi.mock("./FormularioVacante", () => ({
    default: ({ vacanteAEditar }: { vacanteAEditar?: { id: number } | null }) => (
        <div role="dialog" aria-label="Formulario" data-editar={vacanteAEditar?.id ?? "nueva"} />
    ),
}));
vi.mock("./DetalleVacanteModal", () => ({
    default: ({ vacante }: { vacante: { id: number } }) => (
        <div role="dialog" aria-label="Detalle" data-id={vacante.id} />
    ),
}));
vi.mock("./ExtenderVacanteModal", () => ({
    default: () => <div role="dialog" aria-label="Extender" />,
}));

import VacantesClient from "./VacantesClient";

type Props = ComponentProps<typeof VacantesClient>;
const vacante: VacanteEmpresaDTO = {
    id: 5, empresaId: 4, titulo: "Desarrollo", descripcion: "Descripcion suficientemente detallada",
    tipo_contrato: "ESTADIA", modalidad: "REMOTO", estado: "Quintana Roo", municipio: "Chetumal",
    horario: null, habilidades_req: ["React"], idiomas_req: [], sueldo_min: null, sueldo_max: null,
    numPosiciones: 2, estatus: EstatusVacante.ABIERTA, fecha_limite: new Date("2099-06-20T12:00:00Z"),
    cerrada_en: null, procesoConcluidoAt: null, causaConclusion: null,
    createdAt: new Date("2026-01-01T12:00:00Z"), _count: { postulaciones: 0 },
};
const props: Props = {
    vacantes: [vacante], totalVacantes: 1, estatusEmpresa: EstatusEmpresa.APROBADA, filtroTab: "activas",
};

beforeEach(() => vi.resetAllMocks());

describe("VacantesClient", () => {
    it("usa las props como fuente de verdad sin copiar registros", () => {
        const { rerender } = render(<VacantesClient {...props} />);
        expect(screen.getByText("Desarrollo")).toBeInTheDocument();
        rerender(<VacantesClient {...props} vacantes={[{ ...vacante, titulo: "Actualizada" }]} />);
        expect(screen.getByText("Actualizada")).toBeInTheDocument();
        expect(mocks.refresh).not.toHaveBeenCalled();
    });

    it("navega por pestanas con searchParams y marca la activa", () => {
        render(<VacantesClient {...props} />);
        expect(screen.getByRole("link", { name: "Vencidas" })).toHaveAttribute("href", "/empresa/vacantes?tab=vencidas");
        expect(screen.getByRole("link", { name: "Activas" })).toHaveAttribute("href", "/empresa/vacantes");
        expect(screen.getByRole("link", { name: "Activas" })).toHaveAttribute("aria-current", "page");
    });

    it("abre detalle y edicion por identificador", () => {
        render(<VacantesClient {...props} />);
        fireEvent.click(screen.getByRole("button", { name: "Ver detalles" }));
        expect(screen.getByRole("dialog", { name: "Detalle" })).toHaveAttribute("data-id", "5");
        fireEvent.click(screen.getAllByRole("button", { name: "Editar vacante" })[0]);
        expect(screen.getByRole("dialog", { name: "Formulario" })).toHaveAttribute("data-editar", "5");
    });

    it("diferencia ausencia total y categoria vacia", () => {
        const { rerender } = render(<VacantesClient {...props} vacantes={[]} />);
        expect(screen.getByText("No hay vacantes en esta categoría.")).toBeInTheDocument();
        rerender(<VacantesClient {...props} vacantes={[]} totalVacantes={0} />);
        expect(screen.getByText("No tienes vacantes publicadas")).toBeInTheDocument();
    });

    it("bloquea crear y avisa cuando la empresa no esta aprobada", () => {
        render(<VacantesClient {...props} estatusEmpresa={EstatusEmpresa.PENDIENTE} />);
        expect(screen.getByText("Módulo de Vacantes Bloqueado")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Crear Nueva Vacante" })).toBeDisabled();
    });
});
