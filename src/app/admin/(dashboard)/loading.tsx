import { Loader2 } from "lucide-react";

function Skeleton({ className = "" }: { className?: string }) {
    return <div className={`animate-pulse bg-slate-200/70 rounded-lg ${className}`} />;
}

export default function AdminDashboardLoading() {
    return (
        <div className="min-h-screen bg-gray-50 flex">
            {/* Sidebar skeleton */}
            <aside className="hidden lg:block w-72 bg-white border-r border-gray-200 shrink-0">
                <div className="p-6 space-y-6">
                    <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-xl" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-3 w-16" />
                        </div>
                    </div>
                    <div className="space-y-2 pt-4 border-t border-gray-100">
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                    </div>
                </div>
            </aside>

            <main className="flex-1 flex flex-col min-w-0">
                <header className="lg:hidden bg-white border-b border-gray-200 p-4 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Skeleton className="w-7 h-7 rounded-lg" />
                        <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton className="w-8 h-8 rounded-md" />
                </header>

                <div className="flex-1 p-6">
                    <div className="flex items-center gap-2 text-xs text-slate-400 font-medium mb-6">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                        <span>Cargando consola administrativa…</span>
                    </div>

                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div className="space-y-2">
                                <Skeleton className="h-7 w-56" />
                                <Skeleton className="h-3 w-72" />
                            </div>
                            <Skeleton className="h-10 w-40 rounded-xl" />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-2">
                                    <Skeleton className="h-3 w-20" />
                                    <Skeleton className="h-7 w-14" />
                                </div>
                            ))}
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm space-y-3">
                            <Skeleton className="h-5 w-40" />
                            <div className="space-y-3">
                                {Array.from({ length: 4 }).map((_, i) => (
                                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
