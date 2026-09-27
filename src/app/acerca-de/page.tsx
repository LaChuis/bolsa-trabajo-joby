import { obtenerIndicadoresPublicos } from "@/lib/indicadoresPublicos";
import AcercaDeClient from "./AcercaDeClient";

export const dynamic = "force-dynamic";

export default async function AcercaDePage() {
    const indicadores = await obtenerIndicadoresPublicos();

    return (
        <AcercaDeClient
            inicialEstudiantes={indicadores.estudiantesRegistrados}
            inicialEmpresas={indicadores.empresasVerificadas}
            inicialVacantes={indicadores.vacantesAbiertas}
        />
    );
}
