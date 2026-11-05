"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { fijarRegresoAVacanteAction } from "@/actions/intentPostulacion";

type Props = {
    titulo: string;
    empresa: string;
    destino: string;
    /** El perfil ya tiene lo necesario para postular (RN-POS-02). */
    listo: boolean;
    /** Joby prometió regresarlo a la vacante al terminar su perfil. */
    regresoPendiente: boolean;
};

export const AVISO_REGRESO_A_VACANTE = "Tu perfil ya tiene lo necesario. Te llevamos a la vacante para que envíes tu postulación.";

/**
 * RN-CTA-16: mientras al perfil le falte algo, Joby promete regresar al estudiante a la vacante; en
 * cuanto lo tiene (al guardar, la página se vuelve a pintar con `listo`), lo lleva de regreso una vez.
 */
export default function AvisoVacantePendienteCliente({ titulo, empresa, destino, listo, regresoPendiente }: Props) {
    const router = useRouter();
    const regresando = useRef(false);

    useEffect(() => {
        if (regresando.current) return;
        if (!listo) {
            if (!regresoPendiente) void fijarRegresoAVacanteAction(true);
            return;
        }
        if (!regresoPendiente) return;
        regresando.current = true;
        void fijarRegresoAVacanteAction(false).then(() => {
            toast.success(AVISO_REGRESO_A_VACANTE);
            router.push(destino);
        });
    }, [listo, regresoPendiente, destino, router]);

    return (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-5 py-4 text-sm text-foreground">
            <BellRing className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
                {listo ? (
                    <>
                        <p className="font-bold">Tienes pendiente tu postulación a «{titulo}»</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {empresa}. Tu perfil ya tiene lo necesario para postularte.
                        </p>
                    </>
                ) : (
                    <>
                        <p className="font-bold">Completa tu perfil para postularte a «{titulo}»</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {empresa}. Cuando tu perfil tenga lo necesario, te llevamos de regreso a la vacante.
                        </p>
                    </>
                )}
            </div>
            {listo && (
                <Link href={destino} className="inline-flex shrink-0 items-center gap-1 self-center text-xs font-bold text-primary hover:underline">
                    Ir a la vacante
                    <ChevronRight className="size-4" />
                </Link>
            )}
        </div>
    );
}
