import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ reservar: vi.fn(), registrar: vi.fn(), ip: vi.fn(), revalidar: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidar }));
vi.mock("@/lib/auth/conexion", () => ({ ipDeLaPeticion: mocks.ip }));
vi.mock("@/lib/soporte/consultas", () => ({ registrarConsulta: mocks.registrar }));
vi.mock("@/lib/soporte/limiteConsultas", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/lib/soporte/limiteConsultas")>()),
    reservarConsulta: mocks.reservar,
}));

import { enviarConsultaSoporteAction } from "./soporte";

const valida = { nombre: "Ana López", correo: "ana@gmail.com", tipoPersona: "ESTUDIANTE" as const, mensaje: "¿Cómo subo mi CV a Joby?" };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.ip.mockResolvedValue("203.0.113.7");
    mocks.reservar.mockResolvedValue(null);
    mocks.registrar.mockResolvedValue({ consultaId: 1, admins: 2, conCorreo: true });
});

describe("RN-NOT-10 enviar una consulta del Centro de ayuda (DEC-056, DEC-066)", () => {
    it("RN-NOT-10 una consulta válida se reserva en los límites y se guarda", async () => {
        expect(await enviarConsultaSoporteAction(valida)).toEqual({ ok: true });
        expect(mocks.reservar).toHaveBeenCalledWith("ana@gmail.com", "203.0.113.7");
        expect(mocks.registrar).toHaveBeenCalledWith({ nombre: "Ana López", correo: "ana@gmail.com", perfil: "ESTUDIANTE", mensaje: valida.mensaje });
        expect(mocks.revalidar).toHaveBeenCalledWith("/admin", "layout");
    });

    it("RN-NOT-10 los datos inválidos no gastan el límite ni se guardan", async () => {
        expect(await enviarConsultaSoporteAction({ ...valida, correo: "no-es-correo" })).toEqual({ ok: false, error: "Ingresa un correo válido." });
        expect(await enviarConsultaSoporteAction({ ...valida, mensaje: "corto" })).toEqual({ ok: false, error: "Cuéntanos brevemente tu consulta." });
        expect(await enviarConsultaSoporteAction({ ...valida, tipoPersona: "OTRA_COSA" as never })).toEqual({ ok: false, error: "Selecciona un perfil." });
        expect(mocks.reservar).not.toHaveBeenCalled();
        expect(mocks.registrar).not.toHaveBeenCalled();
    });

    it("propuesta (KAN-44) con el campo trampa lleno responde como enviada, sin guardar ni gastar el límite", async () => {
        expect(await enviarConsultaSoporteAction({ ...valida, sitioWeb: "https://spam.example" })).toEqual({ ok: true });
        expect(mocks.reservar).not.toHaveBeenCalled();
        expect(mocks.registrar).not.toHaveBeenCalled();
        // Vacío, como lo manda una persona, sí se guarda
        expect(await enviarConsultaSoporteAction({ ...valida, sitioWeb: "" })).toEqual({ ok: true });
        expect(mocks.registrar).toHaveBeenCalledTimes(1);
    });

    it("DEC-066 al pasar un límite no se guarda y dice cuánto falta (PM, 2026-11-23)", async () => {
        mocks.reservar.mockResolvedValue({ limite: "correo", esperaMs: 3 * 60 * 60_000 });
        expect(await enviarConsultaSoporteAction(valida)).toEqual({
            ok: false, error: "Ya recibimos 3 consultas de este correo. Podrás enviar otra en 3 horas.",
        });
        expect(mocks.registrar).not.toHaveBeenCalled();
    });

    it("RN-NOT-10 si falla la base, pide intentarlo de nuevo", async () => {
        const consola = vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.registrar.mockRejectedValue(new Error("se cayó"));
        expect(await enviarConsultaSoporteAction(valida)).toEqual({ ok: false, error: "No pudimos registrar tu consulta. Intenta de nuevo." });
        consola.mockRestore();
    });
});
