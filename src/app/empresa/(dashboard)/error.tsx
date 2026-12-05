"use client";

import { AlertTriangle } from "lucide-react";

export default function EmpresaDashboardError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-gray-100">
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-10 h-10 text-red-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">No se pudo cargar esta sección</h3>
            <p className="text-gray-500 max-w-xs mx-auto mb-8 font-medium">
                Ocurrió un problema al obtener tus datos. Intenta de nuevo.
            </p>
            <button
                type="button"
                onClick={reset}
                className="bg-violet-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-violet-700 transition-all shadow-md active:scale-95"
            >
                Reintentar
            </button>
        </div>
    );
}
