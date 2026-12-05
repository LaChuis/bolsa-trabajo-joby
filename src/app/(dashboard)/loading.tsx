import { Loader2 } from "lucide-react";

function Skeleton({ className = "" }: { className?: string }) {
    return (
        <div
            className={`animate-pulse bg-muted rounded-lg ${className}`}
        />
    );
}

export default function DashboardLoading() {
    return (
        <div className="flex min-h-screen bg-background">
            {/* Sidebar skeleton (desktop) */}
            <aside className="hidden md:block w-72 bg-card border-r border-border shrink-0">
                <div className="p-6 space-y-6">
                    <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-xl" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-3 w-16" />
                        </div>
                    </div>
                    <div className="space-y-2 pt-4 border-t border-border/60">
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                    </div>
                </div>
            </aside>

            {/* Main content skeleton */}
            <main className="flex-1 flex flex-col min-w-0">
                {/* Header móvil skeleton */}
                <header className="md:hidden bg-card border-b border-border p-4 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Skeleton className="w-7 h-7 rounded-lg" />
                        <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton className="w-8 h-8 rounded-md" />
                </header>

                <div className="p-4 md:p-8 flex-1">
                    <div className="max-w-7xl mx-auto w-full space-y-6">
                        {/* Indicador sutil de carga */}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                            <span>Cargando tu espacio…</span>
                        </div>

                        {/* Banner hero skeleton */}
                        <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                            <div className="flex items-start gap-4">
                                <Skeleton className="w-14 h-14 rounded-2xl shrink-0" />
                                <div className="flex-1 space-y-3">
                                    <Skeleton className="h-5 w-1/3" />
                                    <Skeleton className="h-3 w-2/3" />
                                    <Skeleton className="h-3 w-1/2" />
                                </div>
                            </div>
                        </div>

                        {/* Filtros skeleton */}
                        <div className="flex gap-3">
                            <Skeleton className="h-10 w-40 rounded-xl" />
                            <Skeleton className="h-10 w-40 rounded-xl" />
                            <Skeleton className="h-10 w-40 rounded-xl" />
                        </div>

                        {/* Grid de tarjetas skeleton */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={i} className="bg-card rounded-2xl border border-border p-6 shadow-sm space-y-4">
                                    <div className="flex gap-2">
                                        <Skeleton className="h-5 w-20 rounded-md" />
                                        <Skeleton className="h-5 w-16 rounded-md" />
                                    </div>
                                    <div className="flex gap-4">
                                        <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
                                        <div className="flex-1 space-y-2">
                                            <Skeleton className="h-4 w-3/4" />
                                            <Skeleton className="h-3 w-1/2" />
                                        </div>
                                    </div>
                                    <Skeleton className="h-px w-full" />
                                    <div className="flex justify-between">
                                        <Skeleton className="h-3 w-32" />
                                        <Skeleton className="h-3 w-28" />
                                    </div>
                                    <Skeleton className="h-11 w-full rounded-2xl" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}