import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { obtenerOCrearPerfilComunidad } from "@/actions/comunidad/helpers";
import { obtenerConversacionesBandejaAction } from "@/actions/chat/mensajes";
import { obtenerSolicitudesContactoAction } from "@/actions/chat/solicitudes";
import { BandejaMensajesClient } from "@/components/chat/BandejaMensajesClient";
import { redirect } from "next/navigation";

export async function BandejaMensajesPageContent({ searchParams }: { searchParams?: { c?: string } }) {
    const usuario = await getUsuarioAutenticado();
    if (!usuario) {
        redirect("/login");
    }

    const perfilInfo = await obtenerOCrearPerfilComunidad(usuario);
    if (!perfilInfo) {
        return (
            <div className="p-8 text-center text-gray-500">
                No se pudo inicializar su perfil de comunidad y chat.
            </div>
        );
    }

    const [conversaciones, { recibidas, enviadas }] = await Promise.all([
        obtenerConversacionesBandejaAction(),
        obtenerSolicitudesContactoAction()
    ]);

    const conversacionSeleccionadaId = searchParams?.c ? parseInt(searchParams.c, 10) : undefined;

    return (
        <div className="py-2 px-1 sm:px-4 max-w-7xl mx-auto">
            <BandejaMensajesClient
                usuario={usuario}
                perfilComunidad={perfilInfo.perfil}
                conversacionesIniciales={conversaciones}
                solicitudesRecibidasIniciales={recibidas}
                solicitudesEnviadasIniciales={enviadas}
                conversacionSeleccionadaId={conversacionSeleccionadaId}
            />
        </div>
    );
}
