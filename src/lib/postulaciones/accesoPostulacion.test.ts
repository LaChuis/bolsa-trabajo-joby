import { describe, expect, it } from "vitest";
import { EstadoCuenta, EstatusPostulacion, RolUsuario } from "@prisma/client";
import {
    estudianteOcultoAlLector, filtroLectorPostulacion, lectorDePostulacion, lectorPuedeVer,
} from "./accesoPostulacion";

const AHORA = new Date("2026-11-12T12:00:00.000Z");

function usuario(rol: RolUsuario, extra: Record<string, unknown> = {}) {
    return {
        id: 7, rol, estadoCuenta: EstadoCuenta.ACTIVA,
        admin: rol === RolUsuario.ADMIN ? { id: 1, usuarioId: 7 } : null,
        empresa: rol === RolUsuario.EMPRESA ? { id: 4, usuarioId: 7, estatus_verificacion: "APROBADA", primeraAprobacionAt: null } : null,
        estudiante: rol === RolUsuario.ESTUDIANTE ? { id: 3, usuarioId: 7 } : null,
        ...extra,
    } as unknown as Parameters<typeof lectorDePostulacion>[0];
}

const postulacion = (extra: Partial<Parameters<typeof lectorPuedeVer>[1]> = {}) => ({
    estatus: EstatusPostulacion.EN_REVISION, editableHasta: new Date(AHORA.getTime() - 60_000),
    motivoResolucion: null, canceladaAt: null, ...extra,
});

describe("acceso al expediente y al CV de una postulación (RN-POS-05)", () => {
    it("RN-POS-05 lo abren un admin, la empresa y el estudiante con su cuenta, cada uno con su filtro", () => {
        expect(lectorDePostulacion(usuario(RolUsuario.ADMIN))).toEqual({ rol: "ADMIN" });
        const empresa = lectorDePostulacion(usuario(RolUsuario.EMPRESA));
        const estudiante = lectorDePostulacion(usuario(RolUsuario.ESTUDIANTE));
        expect(empresa).toEqual({ rol: "EMPRESA", empresaId: 4 });
        expect(estudiante).toEqual({ rol: "ESTUDIANTE", estudianteId: 3 });
        // D01: la empresa, solo de su vacante y con la gracia terminada; el estudiante, solo las suyas
        expect(filtroLectorPostulacion(empresa!, AHORA)).toEqual({ vacante: { empresaId: 4 }, editableHasta: { lte: AHORA } });
        expect(filtroLectorPostulacion(estudiante!, AHORA)).toEqual({ estudianteId: 3 });
        expect(filtroLectorPostulacion({ rol: "ADMIN" }, AHORA)).toEqual({});
    });

    it("RN-POS-05 nadie más: otro rol, una entidad de otra cuenta o una cuenta que no está activa", () => {
        expect(lectorDePostulacion(usuario(RolUsuario.EMPRESA, { empresa: null, estudiante: { id: 3, usuarioId: 7 } }))).toBeNull();
        expect(lectorDePostulacion(usuario(RolUsuario.ESTUDIANTE, { estudiante: { id: 3, usuarioId: 99 } }))).toBeNull();
        for (const estadoCuenta of [EstadoCuenta.PENDIENTE, EstadoCuenta.DESACTIVADA, EstadoCuenta.BAJA_SOLICITADA]) {
            expect(lectorDePostulacion(usuario(RolUsuario.EMPRESA, { estadoCuenta }))).toBeNull();
            expect(lectorDePostulacion(usuario(RolUsuario.ESTUDIANTE, { estadoCuenta }))).toBeNull();
        }
        // Como hasta ahora, el admin legítimo entra aunque no haya verificado su correo
        expect(lectorDePostulacion(usuario(RolUsuario.ADMIN, { estadoCuenta: EstadoCuenta.PENDIENTE }))).toEqual({ rol: "ADMIN" });
    });

    it("RN-EMP-07 la empresa que no ve a sus candidatos no abre el expediente ni el CV (DEC-026, DEC-029)", () => {
        const yaAprobada = new Date("2026-01-01T12:00:00.000Z");
        const empresaEn = (estatus_verificacion: string, primeraAprobacionAt: Date | null) =>
            lectorDePostulacion(usuario(RolUsuario.EMPRESA, { empresa: { id: 4, usuarioId: 7, estatus_verificacion, primeraAprobacionAt } }));
        expect(empresaEn("SUSPENDIDA", yaAprobada)).toBeNull();
        expect(empresaEn("RECHAZADA", null)).toBeNull();
        expect(empresaEn("SIN_ENVIAR", null)).toBeNull();
        // En correcciones y en revisión, si ya fue aprobada, sí los ve
        expect(empresaEn("REQUIERE_CAMBIOS", yaAprobada)).toEqual({ rol: "EMPRESA", empresaId: 4 });
        expect(empresaEn("PENDIENTE", yaAprobada)).toEqual({ rol: "EMPRESA", empresaId: 4 });
    });

    it("RN-POS-05 la empresa no ve una postulación en gracia ni cancelada, salvo la cancelada por la baja que ya tenía", () => {
        const empresa = { rol: "EMPRESA", empresaId: 4 } as const;
        expect(lectorPuedeVer(empresa, postulacion(), AHORA)).toBe(true);
        expect(lectorPuedeVer(empresa, postulacion({ editableHasta: new Date(AHORA.getTime() + 1) }), AHORA)).toBe(false);
        expect(lectorPuedeVer(empresa, postulacion({ estatus: EstatusPostulacion.CANCELADA }), AHORA)).toBe(false);
        const editableHasta = new Date(AHORA.getTime() - 60_000);
        expect(lectorPuedeVer(empresa, postulacion({
            estatus: EstatusPostulacion.CANCELADA, motivoResolucion: "BAJA_ESTUDIANTE", editableHasta, canceladaAt: AHORA,
        }), AHORA)).toBe(true);
        // El estudiante y el admin la ven siempre
        expect(lectorPuedeVer({ rol: "ESTUDIANTE", estudianteId: 3 }, postulacion({ estatus: EstatusPostulacion.CANCELADA }), AHORA)).toBe(true);
        expect(lectorPuedeVer({ rol: "ADMIN" }, postulacion({ editableHasta: new Date(AHORA.getTime() + 1) }), AHORA)).toBe(true);
    });

    it("RN-GEN-05 a la empresa se le oculta el estudiante que ya no se muestra; al estudiante y al admin no", () => {
        const inactivo = { usuario: { estadoCuenta: EstadoCuenta.DESACTIVADA } };
        expect(estudianteOcultoAlLector({ rol: "EMPRESA", empresaId: 4 }, inactivo)).toBe(true);
        expect(estudianteOcultoAlLector({ rol: "EMPRESA", empresaId: 4 }, null)).toBe(true);
        expect(estudianteOcultoAlLector({ rol: "EMPRESA", empresaId: 4 }, { usuario: { estadoCuenta: EstadoCuenta.ACTIVA } })).toBe(false);
        expect(estudianteOcultoAlLector({ rol: "ADMIN" }, inactivo)).toBe(false);
    });
});
