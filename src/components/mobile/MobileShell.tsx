"use client";

import type { ReactNode } from "react";
import { MobileBottomNav } from "./MobileBottomNav";

interface MobileShellProps {
    children: ReactNode;
}

/**
 * Shell principal de la app móvil.
 *
 * Renderiza el contenido + navbar inferior fija. Las páginas individuales
 * pueden incluir su propio `<MobileHeader>` arriba según lo necesiten.
 *
 * El padding-bottom del contenido lo provee la clase `m-page` (definida
 * en `@layer mobile` de globals.css) para que el contenido nunca quede
 * tapado por la navbar.
 */
export function MobileShell({ children }: MobileShellProps) {
    return (
        <div className="m-no-tap-highlight min-h-screen bg-background text-foreground flex flex-col">
            <div className="flex-1 flex flex-col">{children}</div>
            <MobileBottomNav />
        </div>
    );
}
