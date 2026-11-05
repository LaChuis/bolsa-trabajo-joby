import { prisma } from "@/lib/prisma";
import { leerIntencionPostular } from "@/lib/intentPostulacion";
import { perfilListoParaPostular } from "@/lib/perfilEstudiante";
import { SELECT_PERFIL_PARA_POSTULAR } from "@/lib/postulaciones/regresoAVacante";
import { esVisibleParaEstudiantes } from "@/lib/vacanteEstatus";
import AvisoVacantePendienteCliente from "./AvisoVacantePendienteCliente";

/**
 * RN-CTA-16 (DEC-008): en el perfil, el aviso con la vacante que el estudiante eligió antes de
 * registrarse o de completar su perfil, y el regreso a ella en cuanto tenga lo necesario para postular.
 * Si la vacante ya no recibe postulaciones, no se muestra.
 */
export default async function AvisoVacantePendiente({ usuarioId }: { usuarioId: number }) {
    const intencion = await leerIntencionPostular();
    if (!intencion) return null;

    const [vacante, estudiante] = await Promise.all([
        prisma.vacante.findUnique({
            where: { id: intencion.vacanteId },
            select: {
                titulo: true, estatus: true, fecha_limite: true,
                empresa: { select: { nombre_comercial: true, estatus_verificacion: true, usuario: { select: { estadoCuenta: true } } } },
            },
        }),
        prisma.estudiante.findUnique({ where: { usuarioId }, select: SELECT_PERFIL_PARA_POSTULAR }),
    ]);
    if (!vacante || !estudiante || !esVisibleParaEstudiantes(vacante)) return null;

    return (
        <AvisoVacantePendienteCliente
            titulo={vacante.titulo}
            empresa={vacante.empresa.nombre_comercial}
            destino={intencion.redirect}
            listo={perfilListoParaPostular(estudiante)}
            regresoPendiente={Boolean(intencion.regresarAlCompletar)}
        />
    );
}
