import { obtenerIndicadoresPublicos } from "@/lib/indicadoresPublicos";
import LandingClient from "./page-components/LandingClient";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
    const indicadores = await obtenerIndicadoresPublicos();

    return (
        <LandingClient
            estudiantes={indicadores.estudiantesRegistrados}
            empresasVerificadas={indicadores.empresasVerificadas}
            vacantesAbiertas={indicadores.vacantesAbiertas}
        />
    );
}
