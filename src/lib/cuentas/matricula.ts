import { Prisma, RolUsuario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { ErrorProcesoSeleccion, bloquearCuentaActor } from "@/lib/postulaciones/transaccion";
import { MATRICULA_REGEX, MENSAJE_MATRICULA_INVALIDA } from "@/lib/registro/esquemas";

// RN-CTA-20 (DEC-013, DEC-045): solo la escuela corrige la matrícula, con un motivo, y queda en la
// bitácora quién la cambió, cuándo y por qué (RN-ADM-07, DEC-050).

export const ACCION_MATRICULA_CORREGIDA = "ESTUDIANTE_MATRICULA_CORREGIDA";
export const MAX_CARACTERES_MOTIVO_MATRICULA = 500;
export const AVISO_MATRICULA_EN_USO = "Esa matrícula ya la usa otra cuenta.";

// Texto provisional, por confirmar con el PM (fila 10 de «Detalles por definir»). No muestra el motivo.
export function correoMatriculaCorregida(matricula: string) {
    return {
        subject: "Corregimos tu matrícula - Joby",
        title: "Tu matrícula se actualizó",
        message: `Hola,\n\nLa escuela corrigió la matrícula de tu cuenta de Joby. Tu matrícula ahora es ${matricula}.\n\nSi crees que es un error, comunícate con Vinculación de la UT Chetumal.`,
    };
}

export async function corregirMatricula(adminUsuarioId: number, estudianteId: number, matricula: string, motivo: string) {
    const nueva = matricula.trim();
    const motivoLimpio = motivo.trim();
    if (!MATRICULA_REGEX.test(nueva)) throw new ErrorProcesoSeleccion(MENSAJE_MATRICULA_INVALIDA);
    if (!motivoLimpio) throw new ErrorProcesoSeleccion("Escribe el motivo de la corrección.");
    if (motivoLimpio.length > MAX_CARACTERES_MOTIVO_MATRICULA) {
        throw new ErrorProcesoSeleccion(`El motivo no puede pasar de ${MAX_CARACTERES_MOTIVO_MATRICULA} caracteres.`);
    }

    let correo: string;
    try {
        correo = await prisma.$transaction(async (tx) => {
            const admin = await bloquearCuentaActor(tx, { usuarioId: adminUsuarioId, rol: RolUsuario.ADMIN, exigirVerificado: false });
            if (!admin.admin) throw new ErrorProcesoSeleccion("No tienes permisos para esta acción administrativa.");
            await tx.$queryRaw`SELECT id FROM "Estudiante" WHERE id = ${estudianteId} FOR UPDATE`;
            const estudiante = await tx.estudiante.findUnique({
                where: { id: estudianteId },
                select: { matricula: true, usuario: { select: { correo: true } } },
            });
            if (!estudiante) throw new ErrorProcesoSeleccion("El estudiante no existe.");
            if (estudiante.matricula === nueva) throw new ErrorProcesoSeleccion("Es la misma matrícula que ya tiene.");
            const enUso = await tx.estudiante.findUnique({ where: { matricula: nueva }, select: { id: true } });
            if (enUso) throw new ErrorProcesoSeleccion(AVISO_MATRICULA_EN_USO);

            await tx.estudiante.update({ where: { id: estudianteId }, data: { matricula: nueva } });
            await tx.bitacoraAdmin.create({ data: {
                adminId: admin.admin.id, accion: ACCION_MATRICULA_CORREGIDA,
                objetivoTipo: "ESTUDIANTE", objetivoId: estudianteId, motivo: motivoLimpio,
                antes: { matricula: estudiante.matricula }, despues: { matricula: nueva },
            } });
            return estudiante.usuario.correo;
        });
    } catch (error) {
        // Dos correcciones a la vez hacia la misma matrícula: la segunda choca con el índice único
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw new ErrorProcesoSeleccion(AVISO_MATRICULA_EN_USO);
        }
        throw error;
    }

    // RN-NOT-03: los cambios de su cuenta le llegan por correo
    const aviso = correoMatriculaCorregida(nueva);
    await sendEmail({ to: correo, ...aviso, type: "INFO" }).catch((error) => {
        console.error("[matrícula] No se pudo avisar al estudiante:", error);
    });
}

/** El historial de correcciones de la matrícula de un estudiante, para su ficha en el panel. */
export async function historialMatricula(estudianteId: number) {
    const registros = await prisma.bitacoraAdmin.findMany({
        where: { objetivoTipo: "ESTUDIANTE", objetivoId: estudianteId, accion: ACCION_MATRICULA_CORREGIDA },
        orderBy: { createdAt: "desc" },
        select: {
            id: true, createdAt: true, motivo: true, antes: true, despues: true,
            admin: { select: { nombre: true, apellidoPaterno: true } },
        },
    });
    const matriculaDe = (valor: Prisma.JsonValue) =>
        valor && typeof valor === "object" && !Array.isArray(valor) && typeof valor.matricula === "string" ? valor.matricula : "—";
    return registros.map((r) => ({
        id: r.id,
        fecha: r.createdAt,
        admin: r.admin ? `${r.admin.nombre} ${r.admin.apellidoPaterno}` : "Sistema",
        anterior: matriculaDe(r.antes),
        nueva: matriculaDe(r.despues),
        motivo: r.motivo ?? "",
    }));
}
