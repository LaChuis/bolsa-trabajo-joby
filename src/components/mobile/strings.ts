/**
 * Strings centralizadas para la app móvil.
 *
 * Centralizar aquí TODOS los textos visibles al usuario en la app móvil
 * tiene dos objetivos:
 *   1. Hacer la UI más fácil de mantener (un solo lugar para copy).
 *   2. Preparar el terreno para i18n: cuando se quiera agregar otro
 *      idioma, basta con mover cada clave a `messages/es.json` y
 *      `messages/en.json` y leerlas via `next-intl` (u otro).
 *
 * Reglas:
 *   - NUNCA concatenar strings ("Hola " + nombre). Usar placeholders.
 *   - Claves agrupadas por pantalla / sección.
 *   - Tipar para evitar typos: `keyof typeof strings`.
 */

export const strings = {
  es: {
    // Login
    login: {
      titulo: "Joby Estudiantes",
      subtitulo: "Inicia sesión con tu correo institucional",
      placeholderCorreo: "Correo electrónico",
      placeholderContrasena: "Contraseña",
      botonEntrar: "Entrar",
      enlaceRegistro: "¿No tienes cuenta? Regístrate en Joby",
      enlaceRecuperar: "¿Olvidaste tu contraseña?",
      errorCredenciales: "Credenciales incorrectas.",
      cargando: "Verificando...",
    },

    // Recuperar contraseña
    recuperar: {
      titulo: "Recuperar contraseña",
      subtitulo: "Te enviaremos un código a tu correo institucional.",
      placeholderCorreo: "Tu correo electrónico",
      botonEnviar: "Enviar código",
      volver: "Volver al inicio de sesión",
      exito: "Revisa tu bandeja de entrada.",
    },

    // Banner legal persistente en chat
    chat: {
      alertaMonitoreo:
        "Esta conversación puede ser revisada por el equipo administrador de Joby para garantizar el uso apropiado de la plataforma. El uso indebido puede resultar en sanciones conforme a la legislación aplicable.",
      placeholderMensaje: "Escribe un mensaje...",
      botonEnviar: "Enviar",
      sinChats: "Aún no tienes conversaciones.",
      sinChatsSub:
        "Cuando alguien te escriba o invites a otro estudiante, aparecerá aquí.",
      botonNuevaConversacion: "Nueva conversación",
      tabEstudiantes: "Con estudiantes",
      tabEmpresas: "Con empresas",
      invitacionesPendientes: "Invitaciones pendientes",
      confirmarEnvioTitulo: "Confirmar envío",
      confirmarEnvioCuerpo:
        "Recuerda que esta conversación puede ser monitoreada por la administración de Joby. ¿Deseas continuar?",
    },

    // Comunidad
    comunidad: {
      tabMuro: "Muro",
      tabCarrera: "Mi carrera",
      tabRed: "Red estudiantil",
      botonPublicar: "Publicar",
      placeholderPublicar: "¿Qué quieres compartir con la comunidad?",
      sinPublicaciones: "Aún no hay publicaciones.",
      sinPublicacionesSub: "Sé el primero en compartir algo con tu comunidad.",
      publicarDeshabilitadoTitulo: "Publicar deshabilitado",
      publicarDeshabilitadoCuerpo:
        "Activa 'Permitir publicar en comunidad' en Configuración para poder crear publicaciones y comentar.",
      accionLike: "Me gusta",
      accionComentar: "Comentar",
      accionCompartir: "Compartir",
      accionReportar: "Reportar",
    },

    // Perfil
    perfil: {
      titulo: "Mi perfil",
      matricula: "Matrícula",
      carrera: "Carrera",
      universidad: "Universidad",
      correo: "Correo institucional",
      botonEditarCompleto: "Editar perfil completo",
      notaEditarCompleto:
        "La edición completa de tu perfil (CV, experiencias, proyectos) se realiza en la versión web de Joby.",
    },

    // Configuración
    config: {
      titulo: "Configuración",
      seccionComunidad: "Comunidad",
      togglePermitirPublicar: "Permitir publicar en comunidad",
      togglePermitirPublicarDesc:
        "Si está activo, puedes crear publicaciones y comentar en la comunidad.",
      seccionNotificaciones: "Notificaciones",
      toggleNotificacionesPush: "Notificaciones push",
      toggleNotificacionesPushDesc:
        "Recibe avisos cuando te escriban al chat o haya actividad relevante.",
      seccionLegal: "Legal",
      enlaceTerminos: "Términos y Condiciones",
      enlacePrivacidad: "Aviso de Privacidad",
      seccionSesion: "Sesión",
      botonCerrarSesion: "Cerrar sesión",
      botonEliminarCuenta: "Eliminar cuenta",
      botonEliminarCuentaDesc:
        "La eliminación de cuenta se gestiona desde la versión web de Joby.",
      versionApp: "Versión",
    },

    // Bottom nav
    nav: {
      comunidad: "Comunidad",
      chat: "Chat",
      perfil: "Perfil",
      config: "Config",
    },

    // Genéricos
    generico: {
      cargando: "Cargando...",
      error: "Algo salió mal. Intenta de nuevo.",
      sinConexion: "Sin conexión a internet.",
      reintentar: "Reintentar",
      cancelar: "Cancelar",
      confirmar: "Confirmar",
      aceptar: "Aceptar",
      cerrar: "Cerrar",
      volver: "Volver",
      guardar: "Guardar",
    },
  },
} as const;

export type Locale = keyof typeof strings;
export type StringKey = keyof typeof strings.es;

/**
 * Helper para leer un string. Hoy solo soporta `es`. Mañana, cuando se
 * integre i18n real, esto se reemplaza por una llamada a `next-intl`
 * (o similar) sin tocar los call sites.
 */
export function t(clave: string): string {
  const claves = clave.split(".");
  let actual: unknown = strings.es;
  for (const k of claves) {
    if (actual && typeof actual === "object" && k in actual) {
      actual = (actual as Record<string, unknown>)[k];
    } else {
      // Fallback defensivo: nunca romper la UI por una clave faltante.
      return `[[${clave}]]`;
    }
  }
  return typeof actual === "string" ? actual : `[[${clave}]]`;
}
