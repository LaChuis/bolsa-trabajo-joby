"use client"

import { CheckCircle2, AlertTriangle, AlertOctagon, XCircle } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { NivelSalud } from "@/lib/saludEmpresa"

type Props = {
    nivel: NivelSalud
    faltantes: string[]
}

const ESTILO: Record<NivelSalud, {
    bg: string
    text: string
    label: string
    Icon: typeof CheckCircle2
    pulse: boolean
}> = {
    OPTIMA: {
        bg: "bg-emerald-100",
        text: "text-emerald-700",
        label: "Óptima",
        Icon: CheckCircle2,
        pulse: false,
    },
    DEFICIENTE: {
        bg: "bg-amber-100",
        text: "text-amber-700",
        label: "Deficiente",
        Icon: AlertTriangle,
        pulse: false,
    },
    CRITICA: {
        bg: "bg-red-100",
        text: "text-red-700",
        label: "Crítica",
        Icon: AlertOctagon,
        pulse: true,
    },
}

export default function SaludBadge({ nivel, faltantes }: Props) {
    const { bg, text, label, Icon, pulse } = ESTILO[nivel]

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={`Salud del perfil: ${label}. Ver detalle.`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${bg} ${text} hover:opacity-80 transition-opacity cursor-pointer`}
                >
                    <Icon className={`w-3 h-3 ${pulse ? "animate-pulse" : ""}`} />
                    {label}
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-64 p-4 rounded-2xl shadow-xl bg-white border border-gray-100 relative z-[100]"
            >
                <h4 className="font-bold text-gray-900 text-sm mb-3 flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    Datos faltantes del perfil
                </h4>
                {faltantes.length === 0 ? (
                    <p className="text-sm text-emerald-700 font-medium">
                        El perfil público está completo.
                    </p>
                ) : (
                    <ul className="space-y-2">
                        {faltantes.map((falta) => (
                            <li
                                key={falta}
                                className="flex items-start gap-2 text-sm text-gray-700"
                            >
                                <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                                <span>{falta}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </PopoverContent>
        </Popover>
    )
}
