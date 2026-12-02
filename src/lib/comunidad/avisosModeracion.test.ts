import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/notificaciones/envioAlMomento", () => ({ enviarCorreosAlMomento: vi.fn() }));
vi.mock("@/lib/urlApp", () => ({ urlDeLaApp: () => "https://joby.test" }));

import { advertirAlAutor, avisarReporteALosAdmins } from "./avisosModeracion";
import { enviarCorreosAlMomento } from "@/lib/notificaciones/envioAlMomento";

const tx = {
    user: { findMany: vi.fn() },
    notificacion: { createMany: vi.fn() },
    bandejaEstado: { upsert: vi.fn() },
    outboxEvento: { create: vi.fn() },
};

beforeEach(() => vi.clearAllMocks());

describe("avisarReporteALosAdmins (DEC-096, RN-NOT-05)", () => {
    it("deja un aviso en la campana de cada admin activo, con el enlace al caso y sin decir quién reportó", async () => {
        tx.user.findMany.mockResolvedValue([{ id: 7, correo: "a@utchetumal.edu.mx" }, { id: 8, correo: "b@utchetumal.edu.mx" }]);

        await avisarReporteALosAdmins(tx as never, { id: 55, tipoDestino: "COMENTARIO", tipo: "ACOSO" });

        expect(tx.user.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { rol: "ADMIN", estadoCuenta: "ACTIVA", admin: { isNot: null } },
        }));
        const { data } = tx.notificacion.createMany.mock.calls[0][0];
        expect(data).toHaveLength(2);
        expect(data[0]).toEqual({
            usuarioId: 7, tipo: "GENERAL", titulo: "Reporte nuevo en la comunidad",
            mensaje: "Reportaron un(a) comentario por «Acoso o amenazas». Revísalo en Moderación.",
            enlace: "/admin/moderacion?reporte=55",
        });
        expect(tx.outboxEvento.create).not.toHaveBeenCalled();
    });
});

describe("advertirAlAutor (DEC-096)", () => {
    it("al autor le llega el aviso en la campana y un correo con el motivo, una sola vez por reporte", async () => {
        await advertirAlAutor(tx as never, { usuarioId: 40, correo: "rh@hotel.test", tipo: "EMPRESA" }, 55, "Lenguaje ofensivo");

        expect(tx.notificacion.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
            usuarioId: 40, titulo: "Advertencia de la administración de Joby",
            mensaje: expect.stringContaining("Motivo: Lenguaje ofensivo"), enlace: "/empresa/comunidad",
        })] });
        expect(tx.outboxEvento.create).toHaveBeenCalledWith({ data: expect.objectContaining({
            tipo: "ADVERTENCIA_COMUNIDAD", destinatarioEmail: "rh@hotel.test", tipoColor: "WARNING",
            mensaje: expect.stringContaining("Motivo: Lenguaje ofensivo"), enlace: "https://joby.test/empresa/comunidad",
            claveDeduplicacion: "advertencia:55", estado: "PENDIENTE",
        }) });
        expect(enviarCorreosAlMomento).toHaveBeenCalledOnce();
    });

    it("HZ-131 al estudiante lo lleva a su comunidad, no a la de la empresa", async () => {
        await advertirAlAutor(tx as never, { usuarioId: 30, correo: "al@utchetumal.edu.mx", tipo: "ESTUDIANTE" }, 56, "Spam repetido");
        expect(tx.notificacion.createMany.mock.calls[0][0].data[0].enlace).toBe("/comunidad");
    });
});
