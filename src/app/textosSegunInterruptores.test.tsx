// RN-GEN-01, DEC-090: el aviso de privacidad y los términos solo describen las funciones encendidas.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import AvisoPrivacidadPage from "./aviso-de-privacidad/page";
import TerminosCondicionesPage from "./terminos-y-condiciones/page";

const texto = (pagina: () => React.ReactElement) => renderToStaticMarkup(pagina()).replace(/<[^>]+>/g, "");

function encender(valor: string | undefined) {
    for (const variable of ["INTERRUPTOR_CHAT", "INTERRUPTOR_COMUNIDAD", "INTERRUPTOR_ACREDITACIONES"]) vi.stubEnv(variable, valor);
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("textos legales según los interruptores (RN-GEN-01, DEC-090)", () => {
    it("DEC-090 con el chat, la comunidad y las acreditaciones apagados (por defecto) no los mencionan", () => {
        encender(undefined);
        const aviso = texto(AvisoPrivacidadPage);
        const terminos = texto(TerminosCondicionesPage);

        for (const frase of ["mensajería", "Mensajes directos", "chats", "moderación comunitaria", "Acreditar competencias"]) {
            expect(aviso).not.toContain(frase);
        }
        expect(aviso).toContain("los mensajes de sus respuestas a los postulantes");
        expect(aviso).toContain("ningún usuario ajeno puede consultar postulaciones o documentos ajenos");
        for (const frase of ["chats", "Acreditar en tiempo y forma", "denuncia comunitaria"]) expect(terminos).not.toContain(frase);
        expect(terminos).toContain("en las postulaciones con empresas");
        expect(terminos).toContain("La plataforma cuenta con registro de auditoría.");
    });

    it("DEC-090 encendidos, los textos los describen como antes", () => {
        encender("true");
        const aviso = texto(AvisoPrivacidadPage);
        const terminos = texto(TerminosCondicionesPage);

        expect(aviso).toContain("Habilitar el canal de mensajería bidireccional seguro entre reclutadores y candidatos.");
        expect(aviso).toContain("Acreditar competencias profesionales y horas de estadía");
        expect(aviso).toContain("Garantizar la seguridad informática y moderación comunitaria de la plataforma.");
        expect(terminos).toContain("en las postulaciones y chats con empresas");
        expect(terminos).toContain("Acreditar en tiempo y forma las competencias de estadías concluidas.");
        expect(terminos).toContain("sistemas de denuncia comunitaria y registro de auditoría");
    });
});
