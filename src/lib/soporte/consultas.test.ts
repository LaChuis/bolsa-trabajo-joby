import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    create: vi.fn(), admins: vi.fn(), notificaciones: vi.fn(), bandeja: vi.fn(), outbox: vi.fn(), queryRaw: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
    const tx = {
        consultaSoporte: { create: mocks.create },
        user: { findMany: mocks.admins },
        notificacion: { createMany: mocks.notificaciones },
        bandejaEstado: { upsert: mocks.bandeja },
        outboxEvento: { createMany: mocks.outbox },
        $queryRaw: mocks.queryRaw,
    };
    return { prisma: { $transaction: async (fn: (cliente: typeof tx) => unknown) => fn(tx) } };
});

import { registrarConsulta, textosConsulta } from "./consultas";

const ahora = new Date("2026-11-23T18:00:00Z");
const datos = { nombre: "Ana <b>López</b>", correo: " Ana@Gmail.com ", perfil: "EMPRESA" as const, mensaje: "Mi empresa fue rechazada, ¿qué hago?" };
const ADMINS = [{ id: 7, correo: "laura@utchetumal.edu.mx" }, { id: 9, correo: "beto@utchetumal.edu.mx" }];

beforeEach(() => {
    vi.resetAllMocks();
    mocks.create.mockResolvedValue({ id: 41 });
    mocks.admins.mockResolvedValue(ADMINS);
    mocks.notificaciones.mockResolvedValue({ count: 2 });
    mocks.outbox.mockResolvedValue({ count: 2 });
    // Tope diario: es la consulta 5 del día
    mocks.queryRaw.mockResolvedValue([{ intentos: 5, ventanaInicio: ahora }]);
});

describe("RN-NOT-10 guardar una consulta del Centro de ayuda (DEC-056)", () => {
    it("RN-NOT-10 la consulta se guarda en la bandeja con el correo en minúsculas", async () => {
        expect(await registrarConsulta(datos, ahora)).toEqual({ consultaId: 41, admins: 2, conCorreo: true });
        expect(mocks.create).toHaveBeenCalledWith({
            data: { nombre: datos.nombre, correo: "ana@gmail.com", perfil: "EMPRESA", mensaje: datos.mensaje, createdAt: ahora },
            select: { id: true },
        });
    });

    it("RN-NOT-10 avisa en la campana de cada admin activo con enlace a la consulta (como RN-NOT-05)", async () => {
        await registrarConsulta(datos, ahora);
        expect(mocks.admins).toHaveBeenCalledWith(expect.objectContaining({
            where: { rol: "ADMIN", estadoCuenta: "ACTIVA", admin: { isNot: null } },
        }));
        expect(mocks.notificaciones).toHaveBeenCalledWith({
            data: ADMINS.map((admin) => expect.objectContaining({
                usuarioId: admin.id, titulo: "Consulta nueva en el Centro de ayuda",
                mensaje: "«Ana <b>López</b>» (Reclutador de una empresa) escribió al Centro de ayuda.",
                enlace: "/admin/consultas/41",
            })),
        });
        expect(mocks.bandeja).toHaveBeenCalledTimes(2);
    });

    it("RN-NOT-10 dentro del tope diario encola un correo por admin, sin el texto de quien escribió (HZ-71)", async () => {
        await registrarConsulta(datos, ahora);
        const [{ data, skipDuplicates }] = mocks.outbox.mock.calls[0];
        expect(skipDuplicates).toBe(true);
        expect(data).toEqual(ADMINS.map((admin) => expect.objectContaining({
            tipo: "CONSULTA_SOPORTE", destinatarioEmail: admin.correo, enlace: "/admin/consultas/41", enlaceTexto: "Ver consulta",
            claveDeduplicacion: `consulta-soporte:41:${admin.id}`, notBefore: ahora, estado: "PENDIENTE",
        })));
        for (const correo of data) {
            const texto = `${correo.asunto} ${correo.titulo} ${correo.mensaje}`;
            expect(texto).not.toContain("Ana");
            expect(texto).not.toContain("<b>");
            expect(texto).not.toContain("rechazada");
            expect(texto).toContain("Reclutador de una empresa");
        }
    });

    it("DEC-066 después de la consulta 20 del día solo avisa en la campana, sin correo (PM, 2026-11-23)", async () => {
        mocks.queryRaw.mockResolvedValue([{ intentos: 21, ventanaInicio: ahora }]);
        expect(await registrarConsulta(datos, ahora)).toEqual({ consultaId: 41, admins: 2, conCorreo: false });
        expect(mocks.notificaciones).toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("RN-NOT-10 sin admins activos la consulta se guarda igual y no gasta el tope diario", async () => {
        mocks.admins.mockResolvedValue([]);
        expect(await registrarConsulta(datos, ahora)).toEqual({ consultaId: 41, admins: 0, conCorreo: false });
        expect(mocks.create).toHaveBeenCalled();
        expect(mocks.notificaciones).not.toHaveBeenCalled();
        expect(mocks.queryRaw).not.toHaveBeenCalled();
        expect(mocks.outbox).not.toHaveBeenCalled();
    });

    it("textosConsulta usa la etiqueta del perfil del formulario (textos provisionales)", () => {
        expect(textosConsulta("Beto", "ESTUDIANTE").campana.mensaje).toBe("«Beto» (Estudiante o egresado) escribió al Centro de ayuda.");
        expect(textosConsulta("Beto", "OTRO").correo).toEqual({
            asunto: "Consulta nueva en el Centro de ayuda de Joby",
            titulo: "Llegó una consulta nueva",
            mensaje: "Alguien escribió al Centro de ayuda de Joby (perfil: Otro). Revisa la consulta y respóndele desde el panel de administración.",
        });
    });
});
