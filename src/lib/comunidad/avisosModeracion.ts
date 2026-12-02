import type { Prisma, TipoDestinoReporte, TipoReporte } from "@prisma/client";
import { adminsQueRecibenAvisos, avisarEnCampana } from "@/lib/notificaciones/avisos";
import { enviarCorreosAlMomento } from "@/lib/notificaciones/envioAlMomento";
import { urlDeLaApp } from "@/lib/urlApp";
import { ETIQUETA_DESTINO_REPORTE, ETIQUETA_TIPO_REPORTE, type TipoAutor } from "./medidasModeracion";

type TxClient = Prisma.TransactionClient;

/** El caso en el panel; `?reporte=` lo deja abierto. */
export const rutaCasoModeracion = (reporteId: number) => `/admin/moderacion?reporte=${reporteId}`;

/** Donde el autor ve la comunidad: la empresa tiene la suya en su panel (HZ-131). */
const rutaComunidad = (tipo: TipoAutor) => (tipo === "EMPRESA" ? "/empresa/comunidad" : "/comunidad");

/**
 * DEC-096 (RN-NOT-05): cada reporte nuevo llega a la campana de los admins activos, en la misma transacción que lo
 * guarda. Sin correo: cada uno cuesta (DEC-066) y el admin ya lo ve en su panel. El aviso no dice quién reportó.
 */
export async function avisarReporteALosAdmins(tx: TxClient, reporte: { id: number; tipoDestino: TipoDestinoReporte; tipo: TipoReporte }) {
    const admins = await adminsQueRecibenAvisos(tx);
    const destino = ETIQUETA_DESTINO_REPORTE[reporte.tipoDestino].toLowerCase();
    await avisarEnCampana(tx, admins.map((admin) => ({
        usuarioId: admin.id,
        titulo: "Reporte nuevo en la comunidad",
        mensaje: `Reportaron un(a) ${destino} por «${ETIQUETA_TIPO_REPORTE[reporte.tipo]}». Revísalo en Moderación.`,
        enlace: rutaCasoModeracion(reporte.id),
    })));
}

/** Textos de la advertencia. El motivo lo escribe el admin; la plantilla del correo lo escapa (HZ-71). */
export function textosAdvertencia(motivo: string) {
    return {
        campana: {
            titulo: "Advertencia de la administración de Joby",
            mensaje: `Revisamos un reporte sobre lo que publicaste en la comunidad. Motivo: ${motivo}`,
        },
        correo: {
            asunto: "Advertencia sobre tu actividad en la comunidad de Joby",
            titulo: "Recibiste una advertencia",
            mensaje: `La administración de Joby revisó un reporte sobre lo que publicaste en la comunidad y te envía esta advertencia. Motivo: ${motivo}. Si se repite, tu cuenta puede suspenderse.`,
        },
    };
}

/**
 * DEC-096: la advertencia llega al autor en la campana y por correo, dentro de la transacción que resuelve el reporte.
 * El correo sale por la cola; si la transacción se deshace, no sale nada.
 */
export async function advertirAlAutor(
    tx: TxClient,
    autor: { usuarioId: number; correo: string; tipo: TipoAutor },
    reporteId: number,
    motivo: string,
) {
    const textos = textosAdvertencia(motivo);
    const enlace = rutaComunidad(autor.tipo);
    await avisarEnCampana(tx, { usuarioId: autor.usuarioId, ...textos.campana, enlace });
    await tx.outboxEvento.create({
        data: {
            ...textos.correo,
            tipo: "ADVERTENCIA_COMUNIDAD", postulacionId: null, destinatarioEmail: autor.correo,
            enlace: `${urlDeLaApp()}${enlace}`, enlaceTexto: "Ir a la comunidad", tipoColor: "WARNING",
            claveDeduplicacion: `advertencia:${reporteId}`, notBefore: new Date(), estado: "PENDIENTE",
        },
    });
    enviarCorreosAlMomento();
}
