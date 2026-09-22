import { Metadata } from "next";
import { getUsuarioAutenticado } from "@/lib/auth/requireUser";
import { redirect } from "next/navigation";
import {
    obtenerMentoresDisponiblesAction,
    obtenerMisMentoriasAction
} from "@/actions/comunidad/mentorias";
import MentoriasClient from "@/components/comunidad/MentoriasClient";

export const metadata: Metadata = {
    title: "Mentorías Universitarias | Joby UTCH",
    description: "Conecta con compañeros y egresados de la UT Chetumal para recibir orientación en proyectos, estadías y entrevistas.",
};

export const dynamic = "force-dynamic";

export default async function MentoriasPage() {
    const usuario = await getUsuarioAutenticado();
    if (!usuario) {
        redirect("/login");
    }

    const [mentoresRes, misMentoriasRes] = await Promise.all([
        obtenerMentoresDisponiblesAction(),
        obtenerMisMentoriasAction()
    ]);

    return (
        <div className="max-w-5xl mx-auto px-4 py-8">
            <MentoriasClient
                mentoresIniciales={mentoresRes.mentores || []}
                solicitudesEnviadasIniciales={misMentoriasRes.solicitudesEnviadas || []}
                solicitudesRecibidasIniciales={misMentoriasRes.solicitudesRecibidas || []}
                miPerfilMentorInicial={misMentoriasRes.miPerfilMentor || null}
                usuarioId={usuario.id}
                estudianteId={usuario.estudiante?.id}
            />
        </div>
    );
}
