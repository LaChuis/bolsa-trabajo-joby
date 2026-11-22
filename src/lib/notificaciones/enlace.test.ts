// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirEnlaceNotificacion, esRutaInterna } from "./enlace";

afterEach(() => { vi.unstubAllGlobals(); });

describe("abrirEnlaceNotificacion (RN-NOT-08, KAN-43)", () => {
    it("las rutas de Joby van con el router", () => {
        const navegar = vi.fn();
        abrirEnlaceNotificacion("/empresa/inicio", navegar);
        expect(navegar).toHaveBeenCalledExactlyOnceWith("/empresa/inicio");
        expect(esRutaInterna("//otro-sitio.test")).toBe(false);
    });

    it("RN-NOT-08 un mailto: de una consulta de soporte se abre con el navegador, no con el router", () => {
        const assign = vi.fn();
        vi.stubGlobal("location", { ...window.location, assign });
        const navegar = vi.fn();
        abrirEnlaceNotificacion("mailto:ana@example.test", navegar);
        expect(assign).toHaveBeenCalledExactlyOnceWith("mailto:ana@example.test");
        expect(navegar).not.toHaveBeenCalled();
    });

    it("ignora un esquema que no sea de Joby, mailto o http(s), y un aviso sin enlace", () => {
        const assign = vi.fn();
        vi.stubGlobal("location", { ...window.location, assign });
        const navegar = vi.fn();
        abrirEnlaceNotificacion("javascript:alert(1)", navegar);
        abrirEnlaceNotificacion(null, navegar);
        abrirEnlaceNotificacion("//otro-sitio.test/x", navegar);
        expect(assign).not.toHaveBeenCalled();
        expect(navegar).not.toHaveBeenCalled();
    });
});
