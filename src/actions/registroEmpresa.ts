"use server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { Resend } from "resend"
import { toTitleCase } from "@/lib/toTitleCase"
import { eliminarCuentaNoVerificada } from "@/lib/postulaciones/cascadasCuenta"
import { ErrorProcesoSeleccion } from "@/lib/postulaciones/transaccion"
import { anioEnChetumal } from "@/lib/fechasChetumal"
import { describirErroresRegistro, registroEmpresaSchema, type DatosRegistroEmpresa } from "@/lib/registro/esquemas"
import { AVISO_RFC_PENDIENTE, codigoVencido, rutaPantallaCodigo } from "@/lib/registro/registroPendiente"
import { SI_NO_FUISTE_TU, enlaceVerificacion, nuevoCodigo } from "@/lib/registro/codigoVerificacion"
import { establecerCookieRegistroPendiente, responderCorreoRegistrado, type ResultadoRegistro } from "./_registroPendiente"

const resend = new Resend(process.env.RESEND_API_KEY)

export async function registrarEmpresa(entrada: DatosRegistroEmpresa): Promise<ResultadoRegistro> {
    try {
        // RN-CTA-07: el servidor revisa todo lo que revisa el formulario; si algo falla, no se crea nada.
        // El correo puede ser de cualquier dominio y se guarda sin espacios y en minúsculas (RN-CTA-02).
        const validacion = registroEmpresaSchema.safeParse(entrada)
        if (!validacion.success) {
            return { success: false, error: describirErroresRegistro(validacion.error) }
        }
        const datos = validacion.data

        // 1. Verificar si el correo ya existe
        const usuarioExistente = await prisma.user.findUnique({
            where: { correo: datos.correo }
        })

        // RN-CTA-06: una cuenta existente no se modifica. Un registro pendiente con su misma contraseña va a
        // la pantalla del código; cualquier otro caso, "ya está registrado"
        if (usuarioExistente) {
            return responderCorreoRegistrado(usuarioExistente, datos.password)
        }

        // 2. Verificar si el RFC ya está en uso
        if (datos.rfc) {
            const rfcExistente = await prisma.empresa.findUnique({
                where: { rfc: datos.rfc },
                include: { usuario: true }
            })

            // Solo un registro pendiente cede su RFC (DEC-074); cualquier otro estado lo conserva
            if (rfcExistente && rfcExistente.usuario.estadoCuenta !== "PENDIENTE") {
                return { success: false, error: "Este RFC ya está registrado por otra empresa." }
            }
            if (rfcExistente) {
                const pendiente = rfcExistente.usuario
                // DEC-074: mientras su código no vence, el registro nuevo no continúa (sin reenviar ni mostrar el otro correo)
                if (!codigoVencido(pendiente.otpExpiresAt)) {
                    return { success: false, error: AVISO_RFC_PENDIENTE }
                }
                // Con el código vencido, se borra ese registro para liberar el RFC
                if (!await eliminarCuentaNoVerificada(pendiente.id, pendiente.otpExpiresAt)) {
                    return { success: false, error: "El registro de este RFC cambió o ya fue verificado. Vuelve a intentarlo." }
                }
            }
        }

        // 3. Encriptar la contraseña
        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(datos.password, salt)

        // 3.5 Generar OTP Inicial (RN-CTA-04: 15 minutos y 5 intentos)
        const codigo = nuevoCodigo()
        const initialOtp = codigo.otpCode

        // 4. TRANSACCIÓN: Crear Usuario y Perfil Empresa al mismo tiempo
        const nuevoUsuario = await prisma.user.create({
            data: {
                correo: datos.correo,
                password_hash: hashedPassword,
                rol: "EMPRESA",
                aceptaTerminos: true,
                terminosAceptadosAt: new Date(),
                aceptaNotificacionesEmpleo: Boolean(datos.aceptaNotificacionesEmpleo),
                ...codigo,
                ultimo_reenvio_at: new Date(),
                intentos_reenvio: 0,
                empresa: {
                    create: {
                        nombre_comercial: datos.nombre_comercial,
                        rfc: datos.rfc || null,
                        nombre: toTitleCase(datos.nombre),
                        apellidoPaterno: toTitleCase(datos.apellidoPaterno),
                        apellidoMaterno: datos.apellidoMaterno ? toTitleCase(datos.apellidoMaterno) : null,
                        cargo_contacto: toTitleCase(datos.cargo_contacto),
                        // estatus_verificacion queda en SIN_ENVIAR por default
                    }
                }
            }
        })

        // Este navegador queda con acceso a la pantalla del código (HZ-93)
        await establecerCookieRegistroPendiente(nuevoUsuario)
        const enlaceBoton = enlaceVerificacion(nuevoUsuario)

        // 5. Enviar Correo OTP (Diseño adaptado para Empresas)
        const { data: resendData, error: resendError } = await resend.emails.send({
            from: 'Joby Chetumal <no-reply@jobychetumal.online>',
            to: datos.correo,
            subject: 'Verifica tu cuenta corporativa - Joby',
            html: `
        <!DOCTYPE html>
        <html>
        <body style="margin:0; padding:0; background-color:#f4f4f5; font-family:'Helvetica Neue', Helvetica, Arial, sans-serif;">
          <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5; padding: 40px 0;">
            <tr>
              <td align="center">
                <!-- Main Card -->
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color:#ffffff; border-radius:12px; overflow:hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);">
                  <!-- Header -->
                  <tr>
                    <td align="center" style="background-color:#4f46e5; padding:30px 0;">
                      <h1 style="color:#ffffff; margin:0; font-size:28px; font-weight:bold; letter-spacing:1px; font-style:italic;">Joby</h1>
                      <p style="color:#e0e7ff; margin:5px 0 0 0; font-size:14px; font-weight:500;">Portal para Empresas</p>
                    </td>
                  </tr>
                  <!-- Body -->
                  <tr>
                    <td style="padding: 40px 30px; text-align:center;">
                      <h2 style="color:#1f2937; font-size:24px; margin:0 0 20px; font-weight:bold;">Verifica tu cuenta corporativa</h2>
                      <p style="color:#4b5563; font-size:16px; line-height:1.6; margin:0 0 30px;">
                        ¡Gracias por elegir Joby para conectar con el talento de la UT Chetumal! Para comenzar a publicar vacantes y gestionar tu perfil, ingresa este código de verificación:
                      </p>
                      
                      <!-- OTP Box -->
                      <table border="0" cellspacing="0" cellpadding="0" style="margin:0 auto; background-color:#f8fafc; border:2px dashed #6366f1; border-radius:12px;">
                        <tr>
                          <td align="center" style="padding: 20px 40px;">
                            <span style="font-size:38px; font-weight:900; color:#4338ca; letter-spacing:10px;">${initialOtp}</span>
                          </td>
                        </tr>
                      </table>
                      
                      <div style="margin-top: 30px;">
                        <a href="${enlaceBoton}" style="background-color:#4f46e5; color:#ffffff; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                          Ir a verificar mi cuenta
                        </a>
                      </div>
                      
                      <p style="color:#64748b; font-size:14px; margin:20px 0 0 0;">
                        Este código es válido por <strong>15 minutos</strong>.
                      </p>
                      <p style="color:#64748b; font-size:13px; margin:12px 0 0 0;">
                        ${SI_NO_FUISTE_TU}
                      </p>
                    </td>
                  </tr>
                  <!-- Footer -->
                  <tr>
                    <td style="background-color:#f8fafc; padding:20px 30px; text-align:center; border-top:1px solid #e2e8f0;">
                      <p style="color:#94a3b8; font-size:12px; margin:0; line-height:1.5;">
                        Si usted no solicitó este registro, por favor ignore este correo.<br/><br/>
                        &copy; ${anioEnChetumal()} Joby. Plataforma Oficial UT Chetumal.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
            `
        })

        if (resendError) {
            console.error("Resend API Error al Registrar Empresa:", resendError)
            return { success: false, error: `Error de envío: ${resendError.message}.` }
        }

        return { success: true, redirect: rutaPantallaCodigo() }

    } catch (error: unknown) {
        if (error instanceof ErrorProcesoSeleccion) return { success: false, error: error.message }
        console.error("Error en registro de empresa:", error)
        return { success: false, error: "Ocurrió un error inesperado al registrar la empresa." }
    }
}

