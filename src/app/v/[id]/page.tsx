import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { decodeId, encodeId } from "@/lib/hash";

interface Params {
    params: Promise<{ id: string }>;
}

/**
 * Ruta Ultracorta para Vacantes: /v/[hashVacante]
 * Permite que los códigos QR en pantallas y TV tengan URLs muy cortas,
 * facilitando su escaneo rápido con la cámara del celular.
 * Redirige a la página pública de la empresa con la vacante seleccionada.
 */
export default async function VacanteShortLinkPage({ params }: Params) {
    const { id } = await params;
    const vacanteId = decodeId(id);

    if (!vacanteId) {
        notFound();
    }

    const vacante = await prisma.vacante.findUnique({
        where: { id: vacanteId },
        select: {
            id: true,
            empresaId: true,
        },
    });

    if (!vacante) {
        notFound();
    }

    const hashEmpresa = encodeId(vacante.empresaId);
    const hashVacante = encodeId(vacante.id);

    redirect(`/perfil-publico-empresa/${hashEmpresa}?vacante=${hashVacante}`);
}
