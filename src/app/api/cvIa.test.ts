// @vitest-environment node
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
    estudiante: vi.fn(),
    llamar: vi.fn(),
    reservar: vi.fn(),
    registrarTokens: vi.fn(),
    liberar: vi.fn(),
    consultar: vi.fn(),
    tx: {
        estudiante: { update: vi.fn() },
        perfilComunidad: { upsert: vi.fn() },
        experienciaEstudiante: { deleteMany: vi.fn(), createMany: vi.fn() },
        educacionExtra: { deleteMany: vi.fn(), createMany: vi.fn() },
        aIUsageLog: { create: vi.fn() },
    },
}));

vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (fn: (tx: typeof m.tx) => unknown) => fn(m.tx) } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/ia/estudianteIa", () => ({ estudianteParaIa: m.estudiante }));
vi.mock("@/lib/ia/minimax", async (original) => ({ ...(await original<typeof import("@/lib/ia/minimax")>()), llamarMiniMax: m.llamar }));
vi.mock("@/lib/ia/usoIa", async (original) => ({
    ...(await original<typeof import("@/lib/ia/usoIa")>()),
    reservarUsoIa: m.reservar, registrarTokensUsoIa: m.registrarTokens, liberarUsoIa: m.liberar, consultarUsoIa: m.consultar,
}));

import { ErrorProveedorIa } from "@/lib/ia/minimax";
import { GET as getCvUpload, POST as postCvUpload } from "./cv-upload/route";
import { GET as getCvAssistant, POST as postCvAssistant } from "./cv-assistant/route";
import { POST as postImportarIa } from "./perfil/importar-ia/route";

const respuestaIa = (texto: string, tokensEntrada = 100, tokensSalida = 20) => ({ texto, tokensEntrada, tokensSalida });
const DATOS_CV = { resumen: "Desarrolladora", habilidades: ["React"], idiomas: [], experiencias: [], educacion: [] };

function subir(archivo: File) {
    const formData = new FormData();
    formData.append("file", archivo);
    return postCvUpload(new Request("https://joby.test/api/cv-upload", { method: "POST", body: formData }));
}
const imagen = () => new File([new Uint8Array([137, 80, 78, 71])], "cv.png", { type: "image/png" });
const pdfEnBlanco = () => new File([
    "%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
], "cv.pdf", { type: "application/pdf" });

function preguntar(cuerpo: unknown) {
    return postCvAssistant(new Request("https://joby.test/api/cv-assistant", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo),
    }));
}
function importar(cuerpo: unknown) {
    return postImportarIa(new Request("https://joby.test/api/perfil/importar-ia", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo),
    }));
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("INTERRUPTOR_CV_IA", "");
    m.estudiante.mockResolvedValue({ usuarioId: 7, estudianteId: 70 });
    m.reservar.mockResolvedValue({ ok: true, id: 5, restantes: 2 });
    m.registrarTokens.mockResolvedValue(undefined);
    m.liberar.mockResolvedValue(undefined);
    m.tx.perfilComunidad.upsert.mockResolvedValue({ id: 900 });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("cv-upload: analizar un CV (RN-GEN-02, HZ-77)", () => {
    it("HZ-77 quien no es estudiante recibe la respuesta de la revisión de rol y no se gasta nada", async () => {
        m.estudiante.mockResolvedValue({ respuesta: NextResponse.json({ error: "SOLO_ESTUDIANTES" }, { status: 403 }) });
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(403);
        expect(m.reservar).not.toHaveBeenCalled();
        expect(m.llamar).not.toHaveBeenCalled();
    });

    it("RN-GEN-02 al llegar al límite responde 429 con la renovación y no llama a MiniMax", async () => {
        m.reservar.mockResolvedValue({ ok: false, renuevaEl: "2026-12-01" });
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(429);
        expect(await respuesta.json()).toEqual({
            error: "LIMITE_IA", renuevaEl: "2026-12-01",
            message: "Ya usaste tus 3 análisis de CV con IA de este mes. Se renuevan el 1 de diciembre.",
        });
        expect(m.reservar).toHaveBeenCalledWith(7, "CV_PDF_PARSE");
        expect(m.llamar).not.toHaveBeenCalled();
    });

    it("RN-GEN-02 un análisis exitoso devuelve los datos, los usos que quedan y guarda los tokens de las dos llamadas", async () => {
        m.llamar
            .mockResolvedValueOnce(respuestaIa('{"esCV": true}', 50, 5))
            .mockResolvedValueOnce(respuestaIa("```json\n" + JSON.stringify(DATOS_CV) + "\n```", 900, 300));
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(200);
        expect(await respuesta.json()).toEqual({ success: true, data: DATOS_CV, usosRestantes: 2 });
        expect(m.registrarTokens).toHaveBeenCalledWith(5, { tokensEntrada: 950, tokensSalida: 305 });
        expect(m.liberar).not.toHaveBeenCalled();
        expect(m.llamar.mock.calls[0][0].mensajes[1].content[1].image_url.url).toMatch(/^data:image\/png;base64,/);
    });

    it("RN-GEN-02 «no es un CV» cuenta: ya costó una llamada", async () => {
        m.llamar.mockResolvedValueOnce(respuestaIa('{"esCV": false}'));
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(400);
        expect(await respuesta.json()).toMatchObject({ error: "INVALID_DOCUMENT", usosRestantes: 2 });
        expect(m.llamar).toHaveBeenCalledTimes(1);
        expect(m.registrarTokens).toHaveBeenCalledWith(5, { tokensEntrada: 100, tokensSalida: 20 });
        expect(m.liberar).not.toHaveBeenCalled();
    });

    it("RN-GEN-02 HZ-77 una respuesta ilegible cuenta y no se escribe en el registro", async () => {
        m.llamar.mockResolvedValueOnce(respuestaIa('{"esCV": true}')).mockResolvedValueOnce(respuestaIa("Ana López, desarrolladora {incompleto"));
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(422);
        expect(m.liberar).not.toHaveBeenCalled();
        const registrado = [console.log, console.error, console.warn].flatMap((f) => vi.mocked(f).mock.calls.flat()).join(" ");
        expect(registrado).not.toContain("Ana López");
    });

    it("RN-GEN-02 si MiniMax falla, el intento no cuenta y responde 502", async () => {
        m.llamar.mockRejectedValue(new ErrorProveedorIa("MiniMax respondió 500."));
        const respuesta = await subir(imagen());
        expect(respuesta.status).toBe(502);
        expect(await respuesta.json()).toMatchObject({ error: "IA_NO_DISPONIBLE" });
        expect(m.liberar).toHaveBeenCalledWith(5);
    });

    it("un PDF que no se puede leer o sin texto no gasta un uso", async () => {
        const dañado = await subir(new File(["%PDF-1.4 roto"], "cv.pdf", { type: "application/pdf" }));
        expect(dañado.status).toBe(400);
        const enBlanco = await subir(pdfEnBlanco());
        expect(enBlanco.status).toBe(400);
        expect(await enBlanco.json()).toMatchObject({ error: "PDF_SIN_TEXTO" });
        expect(m.reservar).not.toHaveBeenCalled();
        expect(m.llamar).not.toHaveBeenCalled();
    });

    it("GET devuelve el uso del mes con su texto", async () => {
        m.consultar.mockResolvedValue({ limite: 3, usados: 1, restantes: 2, renuevaEl: "2026-12-01" });
        const respuesta = await getCvUpload();
        expect(await respuesta.json()).toEqual({
            limite: 3, usados: 1, restantes: 2, renuevaEl: "2026-12-01", mensaje: "Te quedan 2 de 3 análisis este mes.",
        });
        expect(m.consultar).toHaveBeenCalledWith(7, "CV_PDF_PARSE");
    });
});

describe("cv-assistant: mensajes al asistente (RN-GEN-02, HZ-77)", () => {
    it("RN-GEN-02 el texto sin sentido se contesta sin IA y no gasta un mensaje", async () => {
        const respuesta = await preguntar({ messages: [{ role: "user", text: "a" }] });
        expect(respuesta.status).toBe(200);
        expect(m.reservar).not.toHaveBeenCalled();
        expect(m.llamar).not.toHaveBeenCalled();
    });

    it("RN-GEN-02 al llegar al límite del día responde 429 y no llama a MiniMax", async () => {
        m.reservar.mockResolvedValue({ ok: false, renuevaEl: "2026-11-24" });
        const respuesta = await preguntar({ messages: [{ role: "user", text: "¿Cómo mejoro mi biografía?" }] });
        expect(respuesta.status).toBe(429);
        expect(await respuesta.json()).toMatchObject({ message: "Ya usaste tus 4 mensajes con el asistente de hoy. Se renuevan mañana." });
        expect(m.reservar).toHaveBeenCalledWith(7, "CV_ASSISTANT");
        expect(m.llamar).not.toHaveBeenCalled();
    });

    it("RN-GEN-02 contesta, guarda los tokens y acota cada mensaje a 2,000 caracteres", async () => {
        m.llamar.mockResolvedValue(respuestaIa('{"mensaje": "Agrega logros medibles."}', 400, 60));
        const respuesta = await preguntar({ messages: [{ role: "user", text: `¿Mejoro esto? ${"x".repeat(5_000)}` }], activeSectionName: "Biografía" });
        expect(await respuesta.json()).toEqual({ success: true, data: { mensaje: "Agrega logros medibles." }, usosRestantes: 2 });
        expect(m.registrarTokens).toHaveBeenCalledWith(5, expect.objectContaining({ tokensEntrada: 400, tokensSalida: 60 }));
        const mensajes = m.llamar.mock.calls[0][0].mensajes;
        expect(mensajes.at(-1).content).toHaveLength(2_000);
    });

    it("RN-GEN-02 si MiniMax falla, el mensaje no cuenta y no se devuelve el detalle del error", async () => {
        m.llamar.mockRejectedValue(new ErrorProveedorIa("MiniMax respondió 401."));
        const respuesta = await preguntar({ messages: [{ role: "user", text: "¿Cómo mejoro mi biografía?" }] });
        expect(respuesta.status).toBe(502);
        expect(JSON.stringify(await respuesta.json())).not.toContain("401");
        expect(m.liberar).toHaveBeenCalledWith(5);
    });

    it("HZ-77 si la IA no devuelve JSON, su texto es el mensaje y no se escribe en el registro", async () => {
        m.llamar.mockResolvedValue(respuestaIa("Tu biografía de Ana López está bien."));
        const respuesta = await preguntar({ messages: [{ role: "user", text: "¿Está bien?" }] });
        expect((await respuesta.json()).data).toEqual({ mensaje: "Tu biografía de Ana López está bien." });
        const registrado = [console.log, console.error, console.warn].flatMap((f) => vi.mocked(f).mock.calls.flat()).join(" ");
        expect(registrado).not.toContain("Ana López");
    });

    it("GET devuelve los mensajes que quedan hoy", async () => {
        m.consultar.mockResolvedValue({ limite: 4, usados: 4, restantes: 0, renuevaEl: "2026-11-24" });
        expect((await (await getCvAssistant()).json()).mensaje).toBe("Ya usaste tus 4 mensajes con el asistente de hoy. Se renuevan mañana.");
    });
});

describe("importar-ia: guardar lo que confirmó el estudiante (HZ-77, DEC-039)", () => {
    const experiencia = { empresa: "Acme", puesto: "Practicante", logros: ["Hice A", "Hice B"], fechaInicio: "2025-01-01", fechaFin: null };
    const estudio = { titulo: "TSU en Desarrollo de Software", institucion: "UT Chetumal", año: 2026 };

    it("HZ-77 reemplaza cada sección que trae datos, solo las experiencias declaradas, y no gasta un uso de IA", async () => {
        const respuesta = await importar({
            resumen: " Desarrolladora web ", habilidades: ["React", " "], idiomas: ["Inglés B2"], experiencias: [experiencia], educacion: [estudio],
        });
        expect(respuesta.status).toBe(200);
        expect(await respuesta.json()).toMatchObject({ success: true, conservadas: [] });
        expect(m.tx.estudiante.update).toHaveBeenCalledWith({
            where: { id: 70 }, data: { bio: "Desarrolladora web", habilidades: ["React"], idiomas: ["Inglés B2"] },
        });
        expect(m.tx.experienciaEstudiante.deleteMany).toHaveBeenCalledWith({
            where: { estudianteId: 70, postulacionId: null, estatusConfirmacion: "DECLARADA" },
        });
        expect(m.tx.experienciaEstudiante.createMany.mock.calls[0][0].data[0]).toMatchObject({
            puestoFuncion: "Practicante", aportacionLogro: "Hice A", actividades: "• Hice B", esActual: true,
        });
        expect(m.tx.educacionExtra.deleteMany).toHaveBeenCalledWith({ where: { estudianteId: 70 } });
        expect(m.tx.aIUsageLog.create).not.toHaveBeenCalled();
    });

    it("DEC-039 sin biografía ni habilidades (ni otras secciones) conserva lo que había", async () => {
        const respuesta = await importar({ resumen: "", habilidades: [], idiomas: [], experiencias: [], educacion: [] });
        expect(await respuesta.json()).toMatchObject({
            conservadas: ["biografia", "habilidades", "idiomas", "experiencias", "educacion"],
        });
        expect(m.tx.estudiante.update).toHaveBeenCalledWith({ where: { id: 70 }, data: {} });
        expect(m.tx.experienciaEstudiante.deleteMany).not.toHaveBeenCalled();
        expect(m.tx.educacionExtra.deleteMany).not.toHaveBeenCalled();
    });

    it.each([
        ["un resumen de más de 2,000 caracteres", { resumen: "x".repeat(2_001) }],
        ["más de 50 habilidades", { habilidades: Array.from({ length: 51 }, (_, i) => `H${i}`) }],
        ["un año fuera de rango", { educacion: [{ ...estudio, año: 3000 }] }],
        ["un cuerpo que no es JSON válido", null],
    ])("rechaza %s sin tocar la base", async (_caso, cuerpo) => {
        const respuesta = await importar(cuerpo);
        expect(respuesta.status).toBe(400);
        expect(m.tx.estudiante.update).not.toHaveBeenCalled();
    });

    it("HZ-77 pide ser estudiante", async () => {
        m.estudiante.mockResolvedValue({ respuesta: NextResponse.json({ error: "SOLO_ESTUDIANTES" }, { status: 403 }) });
        expect((await importar({ resumen: "x" })).status).toBe(403);
        expect(m.tx.estudiante.update).not.toHaveBeenCalled();
    });
});
