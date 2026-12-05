import { Loader2 } from "lucide-react";

function Skeleton({ className = "" }: { className?: string }) {
    return (
        <div
            className={`animate-pulse bg-slate-200/70 dark:bg-stone-700/50 rounded-lg ${className}`}
        />
    );
}

export default function MisPostulacionesLoading() {
    return (
        <div className="space-y-6 sm:space-y-8 pb-12 animate-in fade-in duration-300">
            {/* Indicador sutil */}
            <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span>Cargando tus postulaciones…</span>
            </div>

            {/* Hero skeleton */}
            <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
                <div className="p-6 sm:p-8 lg:p-10 space-y-6">
                    <div className="flex items-start gap-4">
                        <Skeleton className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shrink-0" />
                        <div className="flex-1 space-y-3">
                            <Skeleton className="h-5 w-44 rounded-full" />
                            <Skeleton className="h-8 sm:h-10 w-2/3" />
                            <Skeleton className="h-4 w-full max-w-xl" />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <Skeleton key={i} className="h-20 rounded-2xl" />
                        ))}
                    </div>
                    <div className="space-y-2">
                        <Skeleton className="h-3 w-44" />
                        <Skeleton className="h-2 w-full rounded-full" />
                        <Skeleton className="h-3 w-56" />
                    </div>
                </div>
            </div>

            {/* Pills skeleton */}
            <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-4 w-12 mr-1" />
                {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-9 w-32 rounded-xl" />
                ))}
            </div>

            {/* Grid skeleton */}
            <div className="grid grid-cols-1 gap-5 sm:gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div
                        key={i}
                        className="bg-card rounded-3xl border border-border shadow-sm p-5 sm:p-6 space-y-4"
                    >
                        <div className="flex flex-col md:flex-row gap-5 items-start">
                            <Skeleton className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shrink-0" />
                            <div className="flex-1 min-w-0 space-y-3">
                                <div className="flex flex-wrap gap-2">
                                    <Skeleton className="h-5 w-24 rounded-full" />
                                    <Skeleton className="h-5 w-20 rounded-full" />
                                    <Skeleton className="h-5 w-32 rounded-full" />
                                </div>
                                <Skeleton className="h-6 w-3/4" />
                                <Skeleton className="h-4 w-1/2" />
                            </div>
                            <div className="w-full md:w-44 md:pl-6 md:border-l border-border flex md:flex-col items-end justify-between gap-4">
                                <Skeleton className="h-7 w-28" />
                                <Skeleton className="h-5 w-36 rounded-lg" />
                                <div className="flex gap-2">
                                    <Skeleton className="h-8 w-28 rounded-xl" />
                                    <Skeleton className="h-8 w-20 rounded-xl" />
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}