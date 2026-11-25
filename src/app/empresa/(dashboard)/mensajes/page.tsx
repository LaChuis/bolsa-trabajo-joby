import { Metadata } from "next";
import { BandejaMensajesPageContent } from "@/components/chat/BandejaMensajesPageContent";
import { notFound } from "next/navigation";
import { estaEncendido } from "@/lib/interruptores";

export const metadata: Metadata = {
    title: "Mensajes con Candidatos | Joby UTCH",
    description: "Canales de conversación con candidatos y postulantes aprobados.",
};

export const dynamic = "force-dynamic";

export default async function MensajesEmpresaPage({
    searchParams
}: {
    searchParams: Promise<{ c?: string }>;
}) {
    if (!estaEncendido("chat")) notFound();
    const params = await searchParams;
    return <BandejaMensajesPageContent searchParams={params} />;
}
