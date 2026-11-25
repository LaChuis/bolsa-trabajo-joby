import MobileLoginClient from "./MobileLoginClient";
import { motivoSesionInvalida } from "@/lib/session";
import { avisoDeSesionCortada } from "@/lib/auth/estadoCuenta";
import { estaEncendido } from "@/lib/interruptores";

export const dynamic = "force-dynamic";

// RN-CTA-10: igual que en la web, si la sesión de este dispositivo se cortó, el login dice por qué.
export default async function MobileLoginPage() {
    // Con la comunidad apagada (RN-GEN-01), después de entrar va a su perfil en lugar del muro
    return <MobileLoginClient avisoSesion={avisoDeSesionCortada(await motivoSesionInvalida())} inicio={estaEncendido("comunidad") ? "/m/comunidad" : "/m/perfil"} />;
}
