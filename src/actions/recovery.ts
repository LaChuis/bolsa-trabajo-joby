"use server"

import { prisma } from "@/lib/prisma"
import { hashToken } from "@/lib/utils/crypto"
import { RESPUESTA_RECUPERACION, solicitarEnlaceRecuperacion } from "@/lib/auth/recuperacion"
import bcrypt from "bcryptjs"
import { quitarBloqueosLogin } from "@/lib/auth/limiteIntentos"

/**
 * Solicita el restablecimiento de la contraseña para un correo dado. La respuesta es la misma exista o
 * no el correo, aunque se haya pedido hace poco o no se haya podido enviar (HZ-11).
 */
export async function requestPasswordResetAction(formData: FormData) {
  const email = formData.get("email");
  if (typeof email !== "string" || !email.trim()) {
    return { error: "Por favor introduce un correo válido." };
  }

  try {
    await solicitarEnlaceRecuperacion(email.toLowerCase().trim(), urlDeLaApp());
    return { success: true, message: RESPUESTA_RECUPERACION };
  } catch (error) {
    console.error("Error en requestPasswordResetAction:", error);
    return { error: "Ocurrió un error en el servidor. Intenta de nuevo más tarde." };
  }
}

function urlDeLaApp() {
  return process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` :
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"));
}

/**
 * Procesa el cambio de contraseña utilizando un token válido.
 */
export async function resetPasswordAction(token: string, passwordNueva: string) {
  if (!token) return { error: "Token inválido o ausente." };
  if (!passwordNueva || passwordNueva.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }

  try {
    const hashedQueryToken = hashToken(token);

    // Buscar el token en la BD
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashedQueryToken }
    });

    if (!resetRecord) {
      return { error: "El enlace es inválido o ya ha sido utilizado." };
    }

    // Validar vigencia
    if (new Date() > resetRecord.expiresAt) {
      await prisma.passwordResetToken.delete({ where: { id: resetRecord.id } }).catch(() => {});
      return { error: "El enlace ha expirado. Por favor, solicita uno nuevo." };
    }

    // Hashear nueva contraseña
    const salt = await bcrypt.genSalt(10);
    const newPasswordHash = await bcrypt.hash(passwordNueva, salt);

    // Transacción atómica: Actualizar contraseña del usuario y eliminar el token usado
    await prisma.$transaction([
      prisma.user.update({
        where: { correo: resetRecord.email },
        // RN-CTA-17: restablecer la contraseña cierra todas las sesiones abiertas
        data: { password_hash: newPasswordHash, sesionVersion: { increment: 1 } }
      }),
      prisma.passwordResetToken.delete({
        where: { id: resetRecord.id }
      }),
      // RN-CTA-18: restablecer la contraseña quita los bloqueos del login de esa cuenta
      quitarBloqueosLogin(resetRecord.email)
    ]);

    return { success: true };
  } catch (error) {
    console.error("Error en resetPasswordAction:", error);
    return { error: "Error al actualizar la contraseña. Por favor, intenta de nuevo." };
  }
}
