// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace }),
    useSearchParams: () => new URLSearchParams("error=locked"),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import AlertsInterceptor from "./AlertsInterceptor";
import { toast } from "sonner";

describe("AlertsInterceptor", () => {
    it("explica el bloqueo por estado sin afirmar que PENDIENTE no es editable", () => {
        render(<AlertsInterceptor />);

        expect(toast.error).toHaveBeenCalledWith("Edici\u00f3n Bloqueada", {
            description: "La edici\u00f3n no est\u00e1 disponible en el estado actual de tu empresa. Contacta a la administraci\u00f3n para solicitar cambios.",
        });
        expect(replace).toHaveBeenCalledWith("/empresa/inicio", { scroll: false });
    });
});
