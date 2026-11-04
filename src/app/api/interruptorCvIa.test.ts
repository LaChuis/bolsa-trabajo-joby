// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, getSessionMock } = vi.hoisted(() => ({
    prismaMock: {
        estudiante: { findUnique: vi.fn() },
        subscription: { findUnique: vi.fn() },
        aIUsageLog: { count: vi.fn(), create: vi.fn() },
        $transaction: vi.fn(),
    },
    getSessionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/session", () => ({ getSession: getSessionMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { POST as postCvUpload } from "./cv-upload/route";
import { POST as postCvAssistant } from "./cv-assistant/route";
import { POST as postCvOptimize } from "./cv-optimize/route";
import { POST as postImportarIa } from "./perfil/importar-ia/route";

const fetchMock = vi.fn();

function crearPeticion(ruta: string, body: BodyInit, headers: HeadersInit = { "content-type": "application/json" }) {
    return new Request(`https://example.test${ruta}`, { method: "POST", body, headers });
}

function crearFormularioCv() {
    const formData = new FormData();
    formData.append("file", new File(["%PDF-1.4"], "cv.pdf", { type: "application/pdf" }));
    return formData;
}

const rutas = [
    { nombre: "/api/cv-upload", llamar: () => postCvUpload(crearPeticion("/api/cv-upload", crearFormularioCv(), {})) },
    {
        nombre: "/api/cv-assistant",
        llamar: () => postCvAssistant(crearPeticion("/api/cv-assistant", JSON.stringify({ messages: [{ role: "user", text: "hola" }] }))),
    },
    { nombre: "/api/cv-optimize", llamar: () => postCvOptimize(crearPeticion("/api/cv-optimize", JSON.stringify({ bio: "x" }))) },
    {
        nombre: "/api/perfil/importar-ia",
        llamar: () => postImportarIa(crearPeticion("/api/perfil/importar-ia", JSON.stringify({ resumen: "x" }))),
    },
];

function esperarSinBaseDeDatos() {
    expect(prismaMock.estudiante.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.subscription.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.aIUsageLog.count).not.toHaveBeenCalled();
    expect(prismaMock.aIUsageLog.create).not.toHaveBeenCalled();
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
}

describe("APIs del CV con IA con su interruptor", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        fetchMock.mockReset();
        vi.stubGlobal("fetch", fetchMock);
        getSessionMock.mockResolvedValue({ userId: 7 });
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it.each(rutas)("RN-GEN-02 con el CV con IA apagado $nombre se niega sin llamar a MiniMax ni a la base", async ({ llamar }) => {
        vi.stubEnv("INTERRUPTOR_CV_IA", "false");

        const respuesta = await llamar();

        expect(respuesta.status).toBe(404);
        await expect(respuesta.json()).resolves.toEqual({ error: "Esta función no está disponible." });
        expect(fetchMock).not.toHaveBeenCalled();
        expect(getSessionMock).not.toHaveBeenCalled();
        esperarSinBaseDeDatos();
    });

    it.each(rutas)("RN-GEN-02 con el CV con IA encendido $nombre sigue pidiendo sesión, como hoy", async ({ llamar }) => {
        vi.stubEnv("INTERRUPTOR_CV_IA", undefined);
        getSessionMock.mockResolvedValue(null);

        const respuesta = await llamar();

        expect(respuesta.status).toBe(401);
        expect(getSessionMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).not.toHaveBeenCalled();
        esperarSinBaseDeDatos();
    });

    it("RN-GEN-01 con las suscripciones apagadas importar-ia no consulta suscripciones ni límites", async () => {
        vi.stubEnv("INTERRUPTOR_CV_IA", "true");
        vi.stubEnv("INTERRUPTOR_SUSCRIPCIONES", "off");
        prismaMock.estudiante.findUnique.mockResolvedValue(null);

        const respuesta = await postImportarIa(crearPeticion("/api/perfil/importar-ia", JSON.stringify({ resumen: "x" })));

        expect(respuesta.status).toBe(404);
        await expect(respuesta.json()).resolves.toEqual({ error: "Perfil de estudiante no encontrado" });
        expect(prismaMock.subscription.findUnique).not.toHaveBeenCalled();
        expect(prismaMock.aIUsageLog.count).not.toHaveBeenCalled();
    });
});
