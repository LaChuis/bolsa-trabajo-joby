// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/actions/perfil", () => ({
  actualizarConfiguracionEstudiante: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import SeccionDatosPersonales from "./SeccionDatosPersonales";

const estudiante = {
  nombre: "Diego",
  apellidoPaterno: "Beltran",
  apellidoMaterno: "Can",
  matricula: "1234567890",
  carreraId: 1,
  nombre_modificado_at: null,
  cambio_carrera_usado: false,
  periodo_academico: 5,
};
const carreras = [
  { id: 1, nombre: "TI" },
  { id: 2, nombre: "Mecatrónica" },
];

describe("SeccionDatosPersonales", () => {
  it("muestra error de validación cuando se vacía el nombre", async () => {
    const user = userEvent.setup();
    render(<SeccionDatosPersonales isOpen onToggle={() => {}} estudiante={estudiante} carreras={carreras} />);

    await user.clear(screen.getByLabelText("Nombre(s) *"));
    await user.click(screen.getByRole("button", { name: /Guardar cambios/ }));

    expect(screen.getByText("El nombre es requerido")).toBeInTheDocument();
  });

  it("abre el modal de advertencia al cambiar de carrera", async () => {
    const user = userEvent.setup();
    render(<SeccionDatosPersonales isOpen onToggle={() => {}} estudiante={estudiante} carreras={carreras} />);

    await user.selectOptions(screen.getByLabelText("Carrera *"), "2");
    await user.click(screen.getByRole("button", { name: /Guardar cambios/ }));

    expect(screen.getByText("Advertencia de Cambio")).toBeInTheDocument();
  });

  it("llama onToggle al hacer clic en el encabezado", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<SeccionDatosPersonales isOpen={false} onToggle={onToggle} estudiante={estudiante} carreras={carreras} />);

    await user.click(screen.getByRole("button", { name: /Datos Personales y Academia/ }));

    expect(onToggle).toHaveBeenCalled();
  });
});
