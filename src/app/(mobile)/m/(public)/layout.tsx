/**
 * Wrapper para rutas públicas de la app móvil: login y recuperar contraseña.
 *
 * No requiere sesión. Solo provee un contenedor mobile-first consistente
 * con safe-area en iOS / Android edge-to-edge.
 */
export default function MobilePublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="m-no-tap-highlight min-h-screen bg-background text-foreground">
            {children}
        </div>
    );
}
