import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * El logo de Joby: el teléfono con el portafolio sobre el círculo verde. Va donde la marca aparece sola (la pestaña
 * usa `src/app/icon.png`); los encabezados conservan «UT Joby».
 */
export function LogoJoby({ tamano, className, prioridad = false }: { tamano: number; className?: string; prioridad?: boolean }) {
    return (
        <Image
            src="/marca/joby-logo.png"
            alt="Joby"
            width={tamano}
            height={tamano}
            priority={prioridad}
            className={cn("rounded-full", className)}
        />
    );
}
