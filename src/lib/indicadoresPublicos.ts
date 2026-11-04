import { prisma } from "@/lib/prisma";
import { filtroFechaLimiteVigente } from "@/lib/vacanteEstatus";

export type IndicadoresPublicos = {
    estudiantesRegistrados: number;
    empresasVerificadas: number;
    vacantesAbiertas: number;
    cargadoEn: string;
};

export async function obtenerIndicadoresPublicos(): Promise<IndicadoresPublicos> {
    const [estudiantes, empresas, vacantes] = await Promise.all([
        prisma.estudiante.count(),
        prisma.empresa.count({ where: { estatus_verificacion: "APROBADA" } }),
        prisma.vacante.count({
            where: {
                estatus: "ABIERTA",
                empresa: { estatus_verificacion: "APROBADA" },
                AND: [filtroFechaLimiteVigente()],
            },
        }),
    ]);

    return {
        estudiantesRegistrados: estudiantes,
        empresasVerificadas: empresas,
        vacantesAbiertas: vacantes,
        cargadoEn: new Date().toISOString(),
    };
}
