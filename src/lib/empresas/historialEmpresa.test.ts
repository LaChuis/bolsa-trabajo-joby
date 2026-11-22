import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ registros: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { bitacoraAdmin: { findMany: mocks.registros } } }));

import { historialEmpresa } from "./historialEmpresa";

const fecha = new Date("2026-11-18T16:00:00Z");
const admin = { nombre: "Laura", apellidoPaterno: "Díaz" };

describe("historialEmpresa (RN-EMP-12, RN-EMP-16)", () => {
    it("RN-EMP-12 lee de la bitácora solo las acciones de la cuenta de esa empresa, de la más nueva a la más vieja", async () => {
        mocks.registros.mockResolvedValue([]);
        await historialEmpresa(19);
        expect(mocks.registros.mock.calls[0][0]).toMatchObject({
            where: {
                objetivoTipo: "EMPRESA", objetivoId: 19,
                accion: { in: [
                    "EMPRESA_CORREO_CAMBIADO", "EMPRESA_NOMBRE_COMERCIAL_CAMBIADO", "CSF_REVISADA", "CSF_DESCARGADA", "CSF_BORRADA_SIN_ENVIAR",
                    "SOLICITUD_ENVIADA", "EMPRESA_APROBADA", "EMPRESA_CORRECCIONES_PEDIDAS", "EMPRESA_RECHAZADA", "EMPRESA_SUSPENDIDA",
                    "EMPRESA_REACTIVADA", "CUENTA_DESACTIVADA", "CUENTA_REACTIVADA",
                ] },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 100,
        });
    });

    it("RN-EMP-16 RN-EMP-12 dice qué pasó, quién y por qué", async () => {
        mocks.registros.mockResolvedValue([
            { id: 5, createdAt: fecha, accion: "EMPRESA_CORREO_CAMBIADO", actorTipo: "EMPRESA", actorNombre: null, motivo: null, admin: null,
                antes: { correo: "a@e.test" }, despues: { correo: "b@e.test" } },
            { id: 4, createdAt: fecha, accion: "EMPRESA_NOMBRE_COMERCIAL_CAMBIADO", actorTipo: "ADMIN", actorNombre: null, motivo: "Cambió de marca", admin,
                antes: { nombreComercial: "Uno" }, despues: { nombreComercial: "Dos" } },
            { id: 3, createdAt: fecha, accion: "CSF_REVISADA", actorTipo: "ADMIN", actorNombre: null, motivo: null, admin, antes: null, despues: { resultado: "CORRECCION_REQUERIDA" } },
            { id: 2, createdAt: fecha, accion: "CSF_DESCARGADA", actorTipo: "ADMIN", actorNombre: null, motivo: null, admin: null, antes: null, despues: null },
            { id: 1, createdAt: fecha, accion: "CSF_BORRADA_SIN_ENVIAR", actorTipo: "SISTEMA", actorNombre: null, motivo: null, admin: null, antes: null, despues: null },
        ]);
        expect(await historialEmpresa(19)).toEqual([
            { id: 5, fecha, quien: "La empresa", titulo: "Cambio de correo", detalle: "a@e.test → b@e.test", motivo: null },
            { id: 4, fecha, quien: "Laura Díaz", titulo: "Cambio de nombre comercial", detalle: "Uno → Dos", motivo: "Cambió de marca" },
            { id: 3, fecha, quien: "Laura Díaz", titulo: "Revisión de la constancia fiscal", detalle: "No coincide: se pidió corregir", motivo: null },
            { id: 2, fecha, quien: "Un admin que ya no existe", titulo: "Descarga de la constancia fiscal", detalle: null, motivo: null },
            { id: 1, fecha, quien: "Sistema", titulo: "Constancia fiscal borrada", detalle: "No se envió a revisión en 30 días.", motivo: null },
        ]);
    });

    it("RN-ADM-07 muestra la solicitud, los cambios de estado y de la cuenta con el nombre del admin en la fecha (KAN-47)", async () => {
        mocks.registros.mockResolvedValue([
            { id: 9, createdAt: fecha, accion: "EMPRESA_REACTIVADA", actorTipo: "ADMIN", actorNombre: "Laura Pérez", motivo: "Aclarado", admin,
                antes: { estatus: "SUSPENDIDA" }, despues: { estatus: "APROBADA" } },
            { id: 8, createdAt: fecha, accion: "EMPRESA_CORRECCIONES_PEDIDAS", actorTipo: "ADMIN", actorNombre: "Laura Pérez", motivo: "Falta el logo",
                admin, antes: { estatus: "APROBADA" }, despues: { estatus: "REQUIERE_CAMBIOS", csfNueva: true } },
            { id: 7, createdAt: fecha, accion: "CSF_REVISADA", actorTipo: "ADMIN", actorNombre: "Laura Pérez", motivo: "No coincide el RFC", admin,
                antes: { estatus: "PENDIENTE" }, despues: { resultado: "CORRECCION_REQUERIDA", estatus: "REQUIERE_CAMBIOS" } },
            { id: 6, createdAt: fecha, accion: "CUENTA_DESACTIVADA", actorTipo: "ADMIN", actorNombre: null, motivo: "Fraude", admin: null,
                antes: { estadoCuenta: "ACTIVA" }, despues: { estadoCuenta: "DESACTIVADA" } },
            { id: 5, createdAt: fecha, accion: "SOLICITUD_ENVIADA", actorTipo: "EMPRESA", actorNombre: null, motivo: null, admin: null,
                antes: { estatus: "SIN_ENVIAR" }, despues: { estatus: "PENDIENTE" } },
        ]);
        expect(await historialEmpresa(19)).toEqual([
            // El nombre que tenía el admin en la fecha, aunque hoy se llame distinto
            { id: 9, fecha, quien: "Laura Pérez", titulo: "Reactivación", detalle: "Suspendida → Aprobada", motivo: "Aclarado" },
            { id: 8, fecha, quien: "Laura Pérez", titulo: "Correcciones pedidas", detalle: "Aprobada → Requiere cambios · Se pidió una constancia nueva", motivo: "Falta el logo" },
            { id: 7, fecha, quien: "Laura Pérez", titulo: "Revisión de la constancia fiscal", detalle: "No coincide: se pidió corregir · En revisión → Requiere cambios", motivo: "No coincide el RFC" },
            { id: 6, fecha, quien: "Un admin que ya no existe", titulo: "Cuenta desactivada", detalle: "Activa → Desactivada", motivo: "Fraude" },
            { id: 5, fecha, quien: "La empresa", titulo: "Solicitud enviada a revisión", detalle: "Sin enviar → En revisión", motivo: null },
        ]);
    });
});
