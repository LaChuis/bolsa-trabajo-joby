import DashboardShellEmpresa from '@/components/DashboardShellEmpresa';
import { getUsuarioAutenticado } from '@/lib/auth/requireUser';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { calcularProgresoEmpresa } from '@/lib/perfilEmpresa';

export default async function EmpresaLayout({ children }: { children: React.ReactNode; }) {
    const usuario = await getUsuarioAutenticado({
        rolesPermitidos: ["EMPRESA"],
        incluirDetalles: false,
        exigirVerificado: false,
    });

    if (!usuario?.empresa) {
        redirect('/login?tipo=empresa');
    }

    if (!usuario.verifiedAt) {
        redirect(`/verificar-correo?email=${encodeURIComponent(usuario.correo)}`);
    }

    const empresa = await prisma.empresa.findUnique({
        where: { usuarioId: usuario.id },
        include: {
            constanciaFiscal: {
                select: { archivoSubidoAt: true, resultado: true },
            },
        }
    });

    if (!empresa) {
        redirect('/login?tipo=empresa');
    }

    const constanciaFiscalLista =
        empresa.constanciaFiscal?.resultado === "VALIDADA" ||
        (empresa.constanciaFiscal?.resultado === "PENDIENTE" && Boolean(empresa.constanciaFiscal.archivoSubidoAt));
    const { progreso, faltantes, faltantesAlerta } = calcularProgresoEmpresa({ ...empresa, constanciaFiscalLista });

    const perfilReal = {
        nombre_comercial: empresa.nombre_comercial,
        nombre_contacto: `${empresa.nombre} ${empresa.apellidoPaterno}`,
        cargo_contacto: empresa.cargo_contacto,
        ubicacion: empresa.municipio ? `${empresa.municipio}, ${empresa.estado}` : null,
        progreso,
        faltantes,
        faltantesAlerta,
        logoUrl: empresa.logo_url,
        estatus: empresa.estatus_verificacion,
    };

    return (
        <DashboardShellEmpresa perfil={perfilReal}>
            {children}
        </DashboardShellEmpresa>
    );
}
