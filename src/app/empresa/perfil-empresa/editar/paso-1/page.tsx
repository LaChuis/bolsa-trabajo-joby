import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { empresaEditable } from "@/lib/transicionesEmpresa";
import { redirect } from "next/navigation";
import FormPaso1Empresa from "./FormPaso1Empresa";

export default async function Paso1EmpresaPage() {
    const usuario = await getUsuarioAutenticado({
        rolesPermitidos: ["EMPRESA"],
        incluirDetalles: false,
        exigirVerificado: false,
    });
    if (!usuario?.empresa) redirect("/login?tipo=empresa");
    // DEC-014: el estado se lee de estadoCuenta
    if (usuario.estadoCuenta === "PENDIENTE") {
        redirect("/verificar-correo");
    }
    if (!empresaEditable(usuario.empresa.estatus_verificacion)) {
        redirect("/empresa/inicio?error=locked");
    }

    const empresa = await prisma.empresa.findUnique({
        where: { usuarioId: usuario.id },
        include: {
            constanciaFiscal: {
                select: { archivoSubidoAt: true, resultado: true },
            },
        }
    });

    if (!empresa) redirect("/login?tipo=empresa");
    if (!empresaEditable(empresa.estatus_verificacion)) {
        redirect("/empresa/inicio?error=locked");
    }

    const valoresIniciales = {
        rfc: empresa.rfc || "",
        razon_social: empresa.razon_social || "",
        estado: empresa.estado || "",
        municipio: empresa.municipio || "",
    };

    return (
        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
            <h2 className="text-xl font-bold text-gray-800 border-b border-gray-100 pb-2 mb-6">Datos Legales y Ubicación</h2>
            <FormPaso1Empresa
                valoresIniciales={valoresIniciales}
                constanciaFiscal={{
                    disponible: empresa.constanciaFiscal?.resultado === "PENDIENTE" && Boolean(empresa.constanciaFiscal.archivoSubidoAt),
                    validada: empresa.constanciaFiscal?.resultado === "VALIDADA",
                    subidaAt: empresa.constanciaFiscal?.archivoSubidoAt?.toISOString() || null,
                }}
            />
        </div>
    );
}
