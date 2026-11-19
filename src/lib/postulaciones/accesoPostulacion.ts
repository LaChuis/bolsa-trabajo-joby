import { EstadoCuenta, RolUsuario, type EstatusPostulacion, type Prisma } from "@prisma/client";
import type { UsuarioAutenticado } from "@/lib/auth/requireUser";
import { estudianteVisible } from "@/lib/cuentas/visibilidad";
import { esCandidaturaVisibleParaEmpresa } from "@/lib/reglasPostulacion";
import { permisosEmpresa } from "@/lib/empresas/permisosEmpresa";

/**
 * RN-POS-05 (KAN-42): quién abre el expediente y el CV de una postulación. La página del expediente y la
 * dirección del CV usan esta misma regla. RN-EMP-07 (KAN-37): la empresa, solo si su estado le deja ver a sus
 * candidatos (una suspendida no).
 */
export type LectorPostulacion =
    | { rol: "ADMIN" }
    | { rol: "EMPRESA"; empresaId: number }
    | { rol: "ESTUDIANTE"; estudianteId: number };

type UsuarioParaAcceso = Pick<UsuarioAutenticado, "id" | "rol" | "estadoCuenta" | "admin" | "empresa" | "estudiante">;

/**
 * Un admin, una empresa que puede ver a sus candidatos o un estudiante, con su cuenta activa; nadie más. Como hasta ahora, el admin entra aunque
 * su cuenta siga pendiente de verificar; la página del expediente manda a verificar a la empresa y al estudiante.
 */
export function lectorDePostulacion(usuario: UsuarioParaAcceso): LectorPostulacion | null {
    const pendienteAdmin = usuario.estadoCuenta === EstadoCuenta.PENDIENTE && usuario.rol === RolUsuario.ADMIN;
    if (usuario.estadoCuenta !== EstadoCuenta.ACTIVA && !pendienteAdmin) return null;
    if (usuario.rol === RolUsuario.ADMIN && usuario.admin?.usuarioId === usuario.id) return { rol: "ADMIN" };
    if (usuario.rol === RolUsuario.EMPRESA && usuario.empresa?.usuarioId === usuario.id) {
        return permisosEmpresa(usuario.empresa).verCandidatos ? { rol: "EMPRESA", empresaId: usuario.empresa.id } : null;
    }
    if (usuario.rol === RolUsuario.ESTUDIANTE && usuario.estudiante?.usuarioId === usuario.id) {
        return { rol: "ESTUDIANTE", estudianteId: usuario.estudiante.id };
    }
    return null;
}

/** Lo que la consulta filtra antes de leer la copia: la empresa, de su vacante y con la gracia terminada (D01). */
export function filtroLectorPostulacion(lector: LectorPostulacion, ahora: Date = new Date()): Prisma.PostulacionWhereInput {
    switch (lector.rol) {
        case "EMPRESA":
            return { vacante: { empresaId: lector.empresaId }, editableHasta: { lte: ahora } };
        case "ESTUDIANTE":
            return { estudianteId: lector.estudianteId };
        case "ADMIN":
            return {};
    }
}

export interface PostulacionParaAcceso {
    estatus: EstatusPostulacion;
    editableHasta: Date;
    motivoResolucion: string | null;
    canceladaAt: Date | null;
}

/**
 * Lo que la consulta no filtra: la empresa ve lo mismo que en «Candidatos», sin canceladas salvo las que se
 * cancelaron por la baja del estudiante cuando ya las tenía (D04, RN-CTA-12).
 */
export function lectorPuedeVer(lector: LectorPostulacion, postulacion: PostulacionParaAcceso, ahora: Date = new Date()): boolean {
    return lector.rol !== "EMPRESA" || esCandidaturaVisibleParaEmpresa(postulacion, ahora);
}

/** RN-GEN-05: la empresa no ve el expediente ni el CV de un estudiante que ya no se muestra. */
export function estudianteOcultoAlLector(
    lector: LectorPostulacion,
    estudiante: { usuario: { estadoCuenta: EstadoCuenta } | null } | null,
): boolean {
    return lector.rol === "EMPRESA" && !estudianteVisible(estudiante);
}
