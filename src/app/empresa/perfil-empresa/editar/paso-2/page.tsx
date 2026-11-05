import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { empresaEditable } from "@/lib/transicionesEmpresa";
import type { Empresa } from "@prisma/client";
import { redirect } from "next/navigation";
import FormPaso2Empresa from "./FormPaso2Empresa";

export default async function Paso2EmpresaPage() {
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

    const empresa: Empresa = usuario.empresa;
    if (!empresaEditable(empresa.estatus_verificacion)) {
        redirect("/empresa/inicio?error=locked");
    }

    const valoresIniciales = {
        nombre: empresa.nombre || "",
        apellidoPaterno: empresa.apellidoPaterno || "",
        apellidoMaterno: empresa.apellidoMaterno || "",
        cargo_contacto: empresa.cargo_contacto || "",
        telefono_contacto: empresa.telefono_contacto || "",
        contactoAutorizado: empresa.contactoAutorizado,
    };

    return (
        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
            <h2 className="text-xl font-bold text-gray-800 border-b border-gray-100 pb-2 mb-6">Datos del Reclutador</h2>
            <FormPaso2Empresa valoresIniciales={valoresIniciales} />
        </div>
    );
}
