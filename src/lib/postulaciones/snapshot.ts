/**
 * Generador y lector de snapshots inmutables para el proceso de postulación (V1 / V2).
 */

export interface SnapshotPerfilV2 {
    version: 2;
    fechaCaptura: string;
    identidad: {
        nombre: string;
        apellidoPaterno: string;
        apellidoMaterno: string | null;
        matricula: string;
        foto_perfil_url: string | null;
        estado: string | null;
        municipio: string | null;
        reubicacion: string;
        tipos_contrato: string[];
        universidad: string;
        universidadSiglas: string;
        carrera: string;
    };
    bio: string | null;
    habilidades: string[];
    idiomas: string[];
    experiencias: Array<{
        id: number;
        puesto: string;
        empresa: string;
        logros: string[];
        fechaInicio: string | Date;
        fechaFin: string | Date | null;
    }>;
    proyectos: Array<{
        id: number;
        nombre: string;
        descripcion?: string;
        url_enlace: string | null;
        puntos_clave: string[];
        fechaInicio: string | Date;
        fechaFin: string | Date | null;
    }>;
    educacion_extra: Array<{
        id: number;
        titulo: string;
        institucion: string;
        año: number | null;
    }>;
    enlaces: any;
    seccionesCompartidas: {
        compartir_experiencia: boolean;
        compartir_proyectos: boolean;
        compartir_habilidades: boolean;
        compartir_idiomas: boolean;
        compartir_educacion: boolean;
    };
}

export interface SnapshotVacanteV2 {
    titulo: string;
    descripcion: string;
    tipo_contrato: string;
    modalidad: string;
    estado: string | null;
    municipio: string | null;
    horario: string | null;
    sueldo_min: number | null;
    sueldo_max: number | null;
    empresaNombre: string;
    empresaLogo: string | null;
}

export function construirSnapshotPerfil(estudiante: any): SnapshotPerfilV2 {
    return {
        version: 2,
        fechaCaptura: new Date().toISOString(),
        identidad: {
            nombre: estudiante.nombre,
            apellidoPaterno: estudiante.apellidoPaterno,
            apellidoMaterno: estudiante.apellidoMaterno || null,
            matricula: estudiante.matricula,
            foto_perfil_url: estudiante.foto_perfil_url || null,
            estado: estudiante.estado || "Quintana Roo",
            municipio: estudiante.municipio || "Othón P. Blanco",
            reubicacion: estudiante.reubicacion,
            tipos_contrato: estudiante.tipos_contrato || [],
            universidad: estudiante.universidad?.nombre || "Universidad Tecnológica de Chetumal",
            universidadSiglas: estudiante.universidad?.siglas || "UTCH",
            carrera: estudiante.carrera?.nombre || "Carrera no especificada",
        },
        bio: estudiante.bio || null,
        habilidades: Array.isArray(estudiante.habilidades) ? [...estudiante.habilidades] : [],
        idiomas: Array.isArray(estudiante.idiomas) ? [...estudiante.idiomas] : [],
        experiencias: (estudiante.experiencias || []).map((exp: any) => ({
            id: exp.id,
            puesto: exp.puesto,
            empresa: exp.empresa,
            logros: Array.isArray(exp.logros) ? exp.logros : [],
            fechaInicio: exp.fechaInicio,
            fechaFin: exp.fechaFin,
        })),
        proyectos: (estudiante.proyectos || []).map((proy: any) => ({
            id: proy.id,
            nombre: proy.nombre,
            descripcion: proy.descripcion,
            url_enlace: proy.url_enlace,
            puntos_clave: Array.isArray(proy.puntos_clave) ? proy.puntos_clave : [],
            fechaInicio: proy.fechaInicio,
            fechaFin: proy.fechaFin,
        })),
        educacion_extra: (estudiante.educacion_extra || []).map((edu: any) => ({
            id: edu.id,
            titulo: edu.titulo,
            institucion: edu.institucion,
            año: edu.año,
        })),
        enlaces: estudiante.enlaces || null,
        seccionesCompartidas: {
            compartir_experiencia: estudiante.compartir_experiencia ?? true,
            compartir_proyectos: estudiante.compartir_proyectos ?? true,
            compartir_habilidades: estudiante.compartir_habilidades ?? true,
            compartir_idiomas: estudiante.compartir_idiomas ?? true,
            compartir_educacion: estudiante.compartir_educacion ?? true,
        },
    };
}

export function construirSnapshotVacante(vacante: any): SnapshotVacanteV2 {
    return {
        titulo: vacante.titulo,
        descripcion: vacante.descripcion,
        tipo_contrato: vacante.tipo_contrato,
        modalidad: vacante.modalidad,
        estado: vacante.estado,
        municipio: vacante.municipio,
        horario: vacante.horario,
        sueldo_min: vacante.sueldo_min,
        sueldo_max: vacante.sueldo_max,
        empresaNombre: vacante.empresa?.nombre_comercial || "Empresa Confidencial",
        empresaLogo: vacante.empresa?.logo_url || null,
    };
}
