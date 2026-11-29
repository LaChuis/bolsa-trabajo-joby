import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    session: vi.fn(), cambiarCV: vi.fn(), marcar: vi.fn(), estudiante: vi.fn(), actualizar: vi.fn(), secciones: vi.fn(),
}));
vi.mock("@/lib/cv/seccionesMagicCV", () => ({ actualizarSeccionesPropias: mocks.secciones }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/syncPerfilEstudiante", () => ({ marcarPerfilCompletoSiAplica: mocks.marcar, revalidateDashboardEstudiante: vi.fn() }));
vi.mock("@/lib/cv/archivoCV", async (original) => ({
    ...(await original<typeof import("@/lib/cv/archivoCV")>()),
    cambiarCVDelPerfil: mocks.cambiarCV,
}));
vi.mock("@/lib/prisma", () => ({
    prisma: { estudiante: { findUnique: mocks.estudiante, update: mocks.actualizar } },
}));
vi.mock("@react-pdf/renderer", () => ({ renderToBuffer: vi.fn() }));
vi.mock("@/lib/pdf/PlantillaCV", () => ({ PlantillaCV: () => null }));

import { deleteCVAction, uploadCVAction } from "./cv";
import { saveMagicCVAction, saveMagicCVDraftAction } from "./cvGenerator";
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion";

const PDF = Buffer.from("%PDF-1.4 cv del estudiante");
const archivo = (contenido: Buffer | string, tipo = "application/pdf") =>
    new File([typeof contenido === "string" ? contenido : new Uint8Array(contenido)], "cv.pdf", { type: tipo });

function formulario(campo: string, valor: File | string) {
    const datos = new FormData();
    datos.set(campo, valor);
    return datos;
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.session.mockResolvedValue({ userId: 7 });
    mocks.cambiarCV.mockResolvedValue({ estudianteId: 3, teniaCV: true });
    mocks.estudiante.mockResolvedValue({ id: 3, bio: "Bio", habilidades: ["React"], idiomas: [], experiencias: [], proyectos: [], educacion_extra: [] });
});

describe("subir y quitar el CV del perfil (RN-POS-05, DEC-042)", () => {
    it("RN-POS-05 subir guarda el PDF una sola vez con cambiarCVDelPerfil", async () => {
        const res = await uploadCVAction(formulario("cv", archivo(PDF)));
        expect(res).toMatchObject({ success: true });
        expect(mocks.cambiarCV).toHaveBeenCalledWith(7, PDF);
        expect(mocks.marcar).toHaveBeenCalledWith(3);
    });

    it("rechaza lo que no es un PDF sin tocar el perfil", async () => {
        const res = await uploadCVAction(formulario("cv", archivo("<html>no es pdf</html>")));
        expect(res).toEqual({ error: expect.stringMatching(/PDF/) });
        expect(mocks.cambiarCV).not.toHaveBeenCalled();
    });

    it("una cuenta que ya no puede operar recibe el motivo", async () => {
        mocks.cambiarCV.mockRejectedValue(new ErrorProcesoSeleccion("Tu cuenta ya no tiene permiso para esta operación. Inicia sesión de nuevo."));
        expect(await uploadCVAction(formulario("cv", archivo(PDF)))).toEqual({ error: expect.stringMatching(/ya no tiene permiso/) });
    });

    it("RN-POS-05 quitar el CV deja el perfil sin archivo; sin CV avisa", async () => {
        expect(await deleteCVAction()).toEqual({ success: true });
        expect(mocks.cambiarCV).toHaveBeenCalledWith(7, null);
        mocks.cambiarCV.mockResolvedValue({ estudianteId: 3, teniaCV: false });
        expect(await deleteCVAction()).toEqual({ error: "El estudiante no tiene un CV registrado" });
    });
});

describe("guardar el Magic Resume (HZ-81)", () => {
    it("HZ-81 un archivo que no es PDF da error y no guarda nada: ni el CV ni los datos del perfil", async () => {
        const datos = formulario("pdfBlob", archivo("MZ ejecutable", "application/pdf"));
        datos.set("updatedData", JSON.stringify({ bio: "Bio nueva", habilidades: [], idiomas: [] }));
        const res = await saveMagicCVAction(datos);
        expect(res).toEqual({ error: expect.stringMatching(/PDF/) });
        expect(mocks.cambiarCV).not.toHaveBeenCalled();
        expect(mocks.actualizar).not.toHaveBeenCalled();
    });

    it("HZ-81 lo que no es un archivo (un texto en el campo) también se rechaza", async () => {
        const res = await saveMagicCVAction(formulario("pdfBlob", "data:application/pdf;base64,AAAA"));
        expect(res).toEqual({ error: expect.any(String) });
        expect(mocks.cambiarCV).not.toHaveBeenCalled();
    });

    it("HZ-81 un Magic Resume válido se guarda con cambiarCVDelPerfil", async () => {
        const res = await saveMagicCVAction(formulario("pdfBlob", archivo(PDF)));
        expect(res).toMatchObject({ success: true });
        expect(mocks.cambiarCV).toHaveBeenCalledWith(7, PDF);
    });
});

describe("Magic Resume: solo cambia las secciones del estudiante de la sesión (HZ-121)", () => {
    const deOtro = { experiencias: [{ id: 999, puesto: "Cambiado por otro" }], proyectos: [{ id: 998 }], educacion_extra: [{ id: 997 }] };

    it("HZ-121 el borrador pasa las secciones con el estudiante de la sesión, no con los ids que manda el navegador", async () => {
        mocks.estudiante.mockResolvedValue({ id: 3, experiencias: [], proyectos: [], educacion_extra: [] });
        const res = await saveMagicCVDraftAction({ bio: "Bio", ...deOtro });
        expect(res).toEqual({ success: true });
        expect(mocks.secciones).toHaveBeenCalledWith(3, deOtro);
    });

    it("HZ-121 al guardar el PDF, igual", async () => {
        const datos = formulario("pdfBlob", archivo(PDF));
        datos.set("updatedData", JSON.stringify({ bio: "Bio", habilidades: ["React"], ...deOtro }));
        const res = await saveMagicCVAction(datos);
        expect(res).toMatchObject({ success: true });
        expect(mocks.secciones).toHaveBeenCalledWith(3, expect.objectContaining(deOtro));
    });

    it("sin sesión no se toca nada", async () => {
        mocks.session.mockResolvedValue(null);
        expect(await saveMagicCVDraftAction(deOtro)).toEqual({ success: false, error: "No autorizado" });
        expect(mocks.secciones).not.toHaveBeenCalled();
    });
});

describe("Magic Resume: habilidades normalizadas (DEC-089)", () => {
    it("DEC-089 el borrador guarda las habilidades con la forma del catálogo y sin repetidas", async () => {
        mocks.estudiante.mockResolvedValue({ id: 3, experiencias: [], proyectos: [], educacion_extra: [] });
        await saveMagicCVDraftAction({ habilidades: ["nodejs", "Node.js", "sql"] });
        expect(mocks.actualizar).toHaveBeenCalledWith({ where: { id: 3 }, data: { habilidades: ["Node.js", "SQL"] } });
    });
});

