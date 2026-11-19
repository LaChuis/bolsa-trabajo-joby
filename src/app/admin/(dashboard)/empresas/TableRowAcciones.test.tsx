// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/actions/adminEmpresas", () => ({ suspenderEmpresa: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() } }));

import TableRowAcciones from "./TableRowAcciones";

describe("TableRowAcciones (RN-ADM-03)", () => {
    it.each([true, false])("RN-ADM-03 «Suspender Empresa» aparece solo si el servidor lo acepta (puedeSuspender=%s)", (puedeSuspender) => {
        render(<TableRowAcciones empresaId={19} puedeSuspender={puedeSuspender} />);
        fireEvent.click(screen.getByRole("button"));
        expect(screen.getByRole("link", { name: /Ver Perfil Detallado/ })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Suspender Empresa/ }) !== null).toBe(puedeSuspender);
    });
});
