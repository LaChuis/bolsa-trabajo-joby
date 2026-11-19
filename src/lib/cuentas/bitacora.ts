import { Prisma } from "@prisma/client";

/*
 * RN-ADM-07 (DEC-050): bitácora de las acciones de los admins (`BitacoraAdmin`).
 * - `actorTipo`: quién hizo la acción. ADMIN (con `adminId`, o null si ese admin ya se borró), SISTEMA
 *   (una acción automática) o EMPRESA (el cambio de su correo, KAN-38; el envío de su solicitud, KAN-47).
 * - `objetivoTipo` y `objetivoId`: sobre qué. ESTUDIANTE → `Estudiante.id`; EMPRESA → `Empresa.id`;
 *   VACANTE → `Vacante.id`; CUENTA → `User.id`.
 * - `antes` y `despues` pueden tener datos personales (por ejemplo, la matrícula): se vacían cuando se
 *   borra la cuenta del estudiante, en cualquiera de los tres borrados. El `motivo` lo escribe la escuela
 *   y se conserva: no debe llevar datos personales.
 */

export const ACTOR_ADMIN = "ADMIN";
export const ACTOR_SISTEMA = "SISTEMA";
export const ACTOR_EMPRESA = "EMPRESA";
export const OBJETIVO_ESTUDIANTE = "ESTUDIANTE";
export const OBJETIVO_EMPRESA = "EMPRESA";
export const OBJETIVO_VACANTE = "VACANTE";

/** Vacía los datos de antes y después de la bitácora sobre un estudiante cuya cuenta se borra. */
export async function anonimizarBitacoraDeEstudiante(tx: Prisma.TransactionClient, estudianteId: number) {
    await tx.bitacoraAdmin.updateMany({
        where: { objetivoTipo: OBJETIVO_ESTUDIANTE, objetivoId: estudianteId },
        data: { antes: Prisma.DbNull, despues: Prisma.DbNull },
    });
}

/** Lo mismo, a partir de la cuenta: para los borrados de registros sin verificar. */
export async function anonimizarBitacoraDeCuenta(tx: Prisma.TransactionClient, usuarioId: number) {
    const estudiante = await tx.estudiante.findUnique({ where: { usuarioId }, select: { id: true } });
    if (estudiante) await anonimizarBitacoraDeEstudiante(tx, estudiante.id);
}
