"use server";

import { prisma } from "@/lib/prisma";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { filtroVacanteVisibleParaEstudiantes } from "@/lib/vacanteEstatus";
import { urlPerfilPublicoVacante } from "@/lib/vacanteUrls";

export interface RecomendacionExplicable {
    vacanteId: number;
    titulo: string;
    /** El detalle de la vacante (perfil público de la empresa con la vacante abierta) */
    enlace: string;
    empresaNombre: string;
    empresaLogo?: string | null;
    modalidad: string;
    tipoContrato: string;
    estado?: string | null;
    municipio?: string | null;
    sueldoMin?: number | null;
    sueldoMax?: number | null;
    score: number; // 0 a 100
    nivelAfinidad: "ALTA" | "MEDIA" | "EXPLORATORIA";
    razonesPositivas: string[];
    puntosMejora: string[];
    habilidadesCoincidentes: string[];
    habilidadesFaltantes: string[];
}

export async function obtenerRecomendacionesExplicablesAction(): Promise<{
    success: boolean;
    recomendaciones?: RecomendacionExplicable[];
    error?: string;
}> {
    const usuario = await getUsuarioAutenticado();
    if (!usuario || !usuario.estudiante) {
        return { success: false, error: "Solo los estudiantes pueden recibir recomendaciones personalizadas de vacantes." };
    }

    const estudiante = await prisma.estudiante.findUnique({
        where: { id: usuario.estudiante.id },
        include: {
            carrera: true,
            experienciasAcreditadas: {
                where: {
                    estatusConfirmacion: { in: ["CONFIRMADA_EMPRESA", "CONFIRMADA_INSTITUCION"] }
                }
            }
        }
    });

    if (!estudiante) {
        return { success: false, error: "Estudiante no encontrado." };
    }

    // RN-VAC-04 + RN-GEN-05: solo vacantes que el estudiante puede ver (empresa aprobada y activa, vigente).
    const vacantes = await prisma.vacante.findMany({
        where: filtroVacanteVisibleParaEstudiantes(),
        include: {
            empresa: {
                select: {
                    id: true,
                    nombre_comercial: true,
                    logo_url: true,
                    estado: true,
                    municipio: true
                }
            }
        },
        take: 30
    });

    const habilidadesEstudiante = (estudiante.habilidades || []).map(h => h.trim().toLowerCase());
    const tiposContratoBuscados = estudiante.tipos_contrato || [];
    const carreraNombre = estudiante.carrera?.nombre?.toLowerCase() || "";
    const tieneExperienciaConfirmada = estudiante.experienciasAcreditadas.length > 0;

    const recomendaciones: RecomendacionExplicable[] = vacantes.map(vacante => {
        let score = 0;
        const razonesPositivas: string[] = [];
        const puntosMejora: string[] = [];
        const coincidentes: string[] = [];
        const faltantes: string[] = [];

        // 1. Habilidades (Máximo 40 puntos)
        const reqHabs = vacante.habilidades_req || [];
        if (reqHabs.length > 0) {
            reqHabs.forEach(h => {
                const hTrim = h.trim();
                const hLower = hTrim.toLowerCase();
                if (habilidadesEstudiante.some(eh => eh.includes(hLower) || hLower.includes(eh))) {
                    coincidentes.push(hTrim);
                } else {
                    faltantes.push(hTrim);
                }
            });

            const ratio = coincidentes.length / reqHabs.length;
            const puntosHabilidades = Math.round(ratio * 40);
            score += puntosHabilidades;

            if (coincidentes.length > 0) {
                razonesPositivas.push(`Coincides en ${coincidentes.length} habilidad(es) requerida(s): ${coincidentes.slice(0, 3).join(", ")}${coincidentes.length > 3 ? "..." : ""}`);
            }
            if (faltantes.length > 0) {
                puntosMejora.push(`Habilidad requerida no listada en tu perfil: ${faltantes.slice(0, 2).join(", ")}`);
            }
        } else {
            score += 20; // Si no especifica habilidades requeridas
        }

        // 2. Afinidad con Carrera / Título (Máximo 30 puntos)
        const tituloVacanteLower = vacante.titulo.toLowerCase();
        const descripcionLower = vacante.descripcion.toLowerCase();
        
        let matchCarrera = false;
        if (carreraNombre.includes("software") || carreraNombre.includes("tecnolog") || carreraNombre.includes("inform")) {
            if (tituloVacanteLower.includes("desarroll") || tituloVacanteLower.includes("software") || tituloVacanteLower.includes("frontend") || tituloVacanteLower.includes("backend") || tituloVacanteLower.includes("program") || tituloVacanteLower.includes("web") || tituloVacanteLower.includes("sistemas")) {
                matchCarrera = true;
            }
        } else if (carreraNombre.includes("gastro") || carreraNombre.includes("alimento")) {
            if (tituloVacanteLower.includes("cocin") || tituloVacanteLower.includes("chef") || tituloVacanteLower.includes("gastro") || tituloVacanteLower.includes("alimento") || tituloVacanteLower.includes("restauran")) {
                matchCarrera = true;
            }
        } else if (carreraNombre.includes("mecatr") || carreraNombre.includes("manten") || carreraNombre.includes("industr")) {
            if (tituloVacanteLower.includes("manten") || tituloVacanteLower.includes("electr") || tituloVacanteLower.includes("mecatr") || tituloVacanteLower.includes("industr")) {
                matchCarrera = true;
            }
        } else if (carreraNombre.includes("negocio") || carreraNombre.includes("admin") || carreraNombre.includes("turis")) {
            if (tituloVacanteLower.includes("admin") || tituloVacanteLower.includes("ventas") || tituloVacanteLower.includes("recepc") || tituloVacanteLower.includes("turis") || tituloVacanteLower.includes("marketing")) {
                matchCarrera = true;
            }
        }

        if (matchCarrera || descripcionLower.includes(carreraNombre)) {
            score += 30;
            razonesPositivas.push(`Afinidad directa con tu carrera: ${estudiante.carrera?.nombre}`);
        } else {
            score += 10;
        }

        // 3. Tipo de Contrato y Disponibilidad (Máximo 15 puntos)
        if (tiposContratoBuscados.length === 0 || tiposContratoBuscados.includes(vacante.tipo_contrato)) {
            score += 15;
            razonesPositivas.push(`Ofrece modalidad de contratación deseada: ${vacante.tipo_contrato.replace("_", " ")}`);
        } else {
            puntosMejora.push(`La vacante ofrece contrato ${vacante.tipo_contrato.replace("_", " ")}, distinto a tu preferencia habitual.`);
        }

        // 4. Experiencia Acreditada Previa (Máximo 15 puntos)
        if (tieneExperienciaConfirmada) {
            score += 15;
            razonesPositivas.push(`Cuentas con ${estudiante.experienciasAcreditadas.length} experiencia(s) formalmente acreditada(s) por empresas o la UTCH.`);
        }

        // Normalizar a 100
        score = Math.min(100, Math.max(10, score));

        let nivelAfinidad: "ALTA" | "MEDIA" | "EXPLORATORIA" = "EXPLORATORIA";
        if (score >= 75) nivelAfinidad = "ALTA";
        else if (score >= 50) nivelAfinidad = "MEDIA";

        return {
            vacanteId: vacante.id,
            titulo: vacante.titulo,
            enlace: urlPerfilPublicoVacante(vacante.empresaId, vacante.id),
            empresaNombre: vacante.empresa.nombre_comercial,
            empresaLogo: vacante.empresa.logo_url,
            modalidad: vacante.modalidad,
            tipoContrato: vacante.tipo_contrato,
            estado: vacante.estado,
            municipio: vacante.municipio,
            sueldoMin: vacante.sueldo_min,
            sueldoMax: vacante.sueldo_max,
            score,
            nivelAfinidad,
            razonesPositivas,
            puntosMejora,
            habilidadesCoincidentes: coincidentes,
            habilidadesFaltantes: faltantes
        };
    });

    recomendaciones.sort((a, b) => b.score - a.score);

    return {
        success: true,
        recomendaciones
    };
}
