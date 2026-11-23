import type { PerfilConsulta } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { adminsQueRecibenAvisos, avisarEnCampana } from "@/lib/notificaciones/avisos";
import { reservarCorreoDelDia } from "./limiteConsultas";
import { ETIQUETA_PERFIL_CONSULTA, rutaConsulta } from "./perfilesConsulta";

/**
 * Textos del aviso y del correo a los admins (provisionales). El correo no lleva nada de lo que escribió la persona,
 * que puede no tener cuenta: `sendEmail` mete el mensaje en el HTML sin escapar (HZ-71). El perfil es un texto fijo.
 * La campana sí muestra el nombre, porque React lo escapa.
 */
export function textosConsulta(nombre: string, perfil: PerfilConsulta) {
    const etiqueta = ETIQUETA_PERFIL_CONSULTA[perfil];
    return {
        campana: { titulo: "Consulta nueva en el Centro de ayuda", mensaje: `«${nombre}» (${etiqueta}) escribió al Centro de ayuda.` },
        correo: {
            asunto: "Consulta nueva en el Centro de ayuda de Joby",
            titulo: "Llegó una consulta nueva",
            mensaje: `Alguien escribió al Centro de ayuda de Joby (perfil: ${etiqueta}). Revisa la consulta y respóndele desde el panel de administración.`,
        },
    };
}

export type DatosConsulta = { nombre: string; correo: string; perfil: PerfilConsulta; mensaje: string };

export type ConsultaRegistrada = { consultaId: number; admins: number; conCorreo: boolean };

/**
 * RN-NOT-10 (DEC-056, KAN-44): guarda la consulta en la bandeja y, en la misma transacción, avisa en la campana a cada
 * admin activo (como las solicitudes, PM 2026-11-22) y, dentro del tope diario (DEC-066), le encola un correo. Sin
 * admins activos la consulta se guarda igual: la verán en la bandeja. Los límites por correo y por conexión se
 * revisan antes, en la acción.
 */
export async function registrarConsulta(datos: DatosConsulta, ahora = new Date()): Promise<ConsultaRegistrada> {
    return prisma.$transaction(async (tx) => {
        const consulta = await tx.consultaSoporte.create({
            data: {
                nombre: datos.nombre, correo: datos.correo.trim().toLowerCase(), perfil: datos.perfil,
                mensaje: datos.mensaje, createdAt: ahora,
            },
            select: { id: true },
        });
        const admins = await adminsQueRecibenAvisos(tx);
        if (admins.length === 0) return { consultaId: consulta.id, admins: 0, conCorreo: false };

        const textos = textosConsulta(datos.nombre, datos.perfil);
        const enlace = rutaConsulta(consulta.id);
        await avisarEnCampana(tx, admins.map((admin) => ({ usuarioId: admin.id, ...textos.campana, enlace })));

        // Después de la consulta 20 del día, solo bandeja y campana: la cuota de correos es la misma de los códigos
        // de registro (PM, 2026-11-23)
        const conCorreo = await reservarCorreoDelDia(tx, ahora);
        if (conCorreo) {
            await tx.outboxEvento.createMany({
                data: admins.map((admin) => ({
                    ...textos.correo,
                    tipo: "CONSULTA_SOPORTE", postulacionId: null, destinatarioEmail: admin.correo,
                    enlace, enlaceTexto: "Ver consulta", tipoColor: "INFO",
                    claveDeduplicacion: `consulta-soporte:${consulta.id}:${admin.id}`,
                    notBefore: ahora, estado: "PENDIENTE",
                })),
                skipDuplicates: true,
            });
        }
        return { consultaId: consulta.id, admins: admins.length, conCorreo };
    });
}
