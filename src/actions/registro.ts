"use server"
import { prisma } from "@/lib/prisma" // Asumo que tienes tu cliente aquí
import bcrypt from "bcryptjs"
import { redirect } from "next/navigation"
import { Resend } from "resend"
import { sendEmail } from "@/lib/mail"
import { toTitleCase } from "@/lib/toTitleCase"
import { leerIntencionPostular, esRutaInternaPermitida } from "@/lib/intentPostulacion"
import { eliminarCuentaNoVerificada } from "@/lib/postulaciones/cascadasCuenta"
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion"
import {
    correoSchema,
    describirErroresRegistro,
    registroEstudianteSchema,
    type DatosRegistroEstudiante,
} from "@/lib/registro/esquemas"
import { AVISO_MATRICULA_PENDIENTE, CORREO_YA_REGISTRADO, codigoVencido, rutaPantallaCodigo } from "@/lib/registro/registroPendiente"
import { nuevoCodigo } from "@/lib/registro/codigoVerificacion"
import { crearEnlaceVerificacion } from "@/lib/registro/accesoPendiente"
import { establecerCookieRegistroPendiente, llevarAPantallaDeCodigo, type ResultadoRegistro } from "./_registroPendiente"
const resend = new Resend(process.env.RESEND_API_KEY)

export async function registrarEstudiante(datos: DatosRegistroEstudiante, redirectTarget?: string): Promise<ResultadoRegistro> {
    try {
        // Priorizar intent de postulación sobre cualquier redirect explícito
        const intent = await leerIntencionPostular();
        const destinoFinal = intent && esRutaInternaPermitida(intent.redirect)
            ? intent.redirect
            : (esRutaInternaPermitida(redirectTarget ?? "") ? redirectTarget ?? "" : "");

        // RN-CTA-07: el servidor revisa todo lo que revisa el formulario; si algo falla, no se crea nada
        const validacion = registroEstudianteSchema.safeParse(datos)
        if (!validacion.success) {
            return { success: false, error: describirErroresRegistro(validacion.error) }
        }
        const registro = validacion.data

        // 1. Verificar si el correo ya existe
        const usuarioExistente = await prisma.user.findUnique({
            where: { correo: registro.correo }
        })

        // RN-CTA-06: un registro pendiente no se modifica; con su misma contraseña, se lleva a la pantalla del código
        if (usuarioExistente && !usuarioExistente.verifiedAt) {
            return llevarAPantallaDeCodigo(usuarioExistente, registro.password, destinoFinal || undefined)
        }

        // Si ya está verificado, no podemos dejarlo registrarse
        if (usuarioExistente) {
            return { success: false, error: CORREO_YA_REGISTRADO }
        }

        // 1.5 Verificar si la matrícula ya está en uso por otro alumno
        const matriculaExistente = await prisma.estudiante.findUnique({
            where: { matricula: registro.matricula },
            include: { usuario: true }
        })

        if (matriculaExistente?.usuario.verifiedAt) {
            return { success: false, error: "Esta matrícula ya está registrada por otro alumno." }
        }
        if (matriculaExistente) {
            const pendiente = matriculaExistente.usuario
            // DEC-074: mientras su código no vence, el registro nuevo no continúa (sin reenviar ni mostrar el otro correo)
            if (!codigoVencido(pendiente.otpExpiresAt)) {
                return { success: false, error: AVISO_MATRICULA_PENDIENTE }
            }
            // Con el código vencido, se borra ese registro para liberar la matrícula
            if (!await eliminarCuentaNoVerificada(pendiente.id, pendiente.otpExpiresAt)) {
                return { success: false, error: "El registro de esta matrícula cambió o ya fue verificado. Vuelve a intentarlo." }
            }
        }

        const carreraId = Number(registro.carreraId)
        const carrera = await prisma.carrera.findUnique({ where: { id: carreraId }, select: { id: true } })
        if (!carrera) {
            return { success: false, error: "Selecciona una carrera válida." }
        }

        // 2. Encriptar la contraseña
        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(registro.password, salt)

        // 3. Buscar la Universidad (Para vincular al estudiante)
        const universidad = await prisma.universidad.findFirst({
            where: { siglas: 'UTCH' }
        })

        if (!universidad) {
            return { success: false, error: "Error de configuración: Universidad no encontrada." }
        }

        // 5. Generar OTP Inicial para el nuevo usuario (RN-CTA-04: 15 minutos y 5 intentos)
        const codigo = nuevoCodigo()

        // 6. TRANSACCIÓN: Crear Usuario y Perfil Estudiante
        const nuevoUsuario = await prisma.user.create({
            data: {
                correo: registro.correo,
                password_hash: hashedPassword,
                rol: "ESTUDIANTE",
                aceptaTerminos: true,
                terminosAceptadosAt: new Date(),
                aceptaNotificacionesEmpleo: Boolean(registro.aceptaNotificacionesEmpleo),
                ...codigo,
                ultimo_reenvio_at: new Date(),
                intentos_reenvio: 0,
                estudiante: {
                    create: {
                        nombre: toTitleCase(registro.nombre),
                        apellidoPaterno: toTitleCase(registro.apellidoPaterno),
                        apellidoMaterno: registro.apellidoMaterno
                            ? toTitleCase(registro.apellidoMaterno)
                            : null,
                        matricula: registro.matricula,
                        estatus_academico: registro.estatus_academico,
                        // Un egresado no tiene cuatrimestre (RN-CTA-21)
                        periodo_academico: registro.estatus_academico === "ACTIVO" ? Number(registro.periodo_academico) : null,
                        universidadId: universidad.id,
                        carreraId
                    }
                }
            }
        })

        // Este navegador queda con acceso a la pantalla del código (HZ-93)
        await establecerCookieRegistroPendiente(nuevoUsuario)

        // 7. Enviar Correo OTP
        const resMail = await sendEmail({
            to: registro.correo,
            subject: 'Tu código de verificación - Joby',
            title: '¡Bienvenido a la bolsa de trabajo!',
            message: `Casi todo está listo. Para completar la creación de tu cuenta, por favor verifica tu correo ingresando este código de 6 dígitos:\n\n${codigo.otpCode}\n\nEste código expira automáticamente en 15 minutos.`,
            buttonText: "Ir a verificar mi cuenta",
            buttonUrl: await crearEnlaceVerificacion(nuevoUsuario),
            type: "SUCCESS"
        })

        if (!resMail.success) {
            console.error("Mail Error al Registrar:", resMail.error)
            // No bloqueamos el registro si el correo falla, avisamos al usuario
            return { success: true, redirect: rutaPantallaCodigo({ redirect: destinoFinal || undefined, warning: "mail_failed" }) }
        }

        return { success: true, redirect: rutaPantallaCodigo({ redirect: destinoFinal || undefined }) }

    } catch (error: unknown) {
        if (error instanceof ErrorProcesoSeleccion) return { success: false, error: error.message }
        // En Next.js 13/14, si tiramos un redirect, tira un error llamado NEXT_REDIRECT
        // Para no bloquearlo:
        if (error instanceof Error && error.message === "NEXT_REDIRECT") {
            throw error;
        }

        console.error("Error completo en registro:", error)
        return { success: false, error: "Error interno al procesar el registro. Intenta de nuevo." }
    }
}

/**
 * Paso 1 del registro de empresa: el correo debe ser válido, de cualquier dominio, y no estar
 * registrado (RN-CTA-02, RN-EMP-02). Si es de un registro pendiente, con su misma contraseña lleva a
 * la pantalla del código; con otra, dice lo mismo que con una cuenta verificada (RN-CTA-06, HZ-93).
 */
export async function verificarCorreoDisponibleRegistro(correo: string, password: string) {
    try {
        const validacion = correoSchema.safeParse(correo);
        if (!validacion.success) {
            return { disponible: false as const, error: validacion.error.issues[0].message };
        }
        const correoNormalizado = validacion.data;

        const usuarioExistente = await prisma.user.findUnique({
            where: { correo: correoNormalizado },
        })

        if (!usuarioExistente) {
            return { disponible: true as const }
        }

        if (!usuarioExistente.verifiedAt) {
            const resultado = await llevarAPantallaDeCodigo(usuarioExistente, typeof password === "string" ? password : "")
            return resultado.success
                ? { disponible: false as const, redirect: resultado.redirect }
                : { disponible: false as const, error: resultado.error }
        }

        return {
            disponible: false as const,
            error: CORREO_YA_REGISTRADO,
        }
    } catch (error) {
        console.error("Error al verificar correo en registro:", error)
        return { disponible: false as const, error: "No se pudo verificar el correo. Intenta de nuevo." }
    }
}
