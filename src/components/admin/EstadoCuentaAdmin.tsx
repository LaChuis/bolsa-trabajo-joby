"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, ShieldOff, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { desactivarCuentaAction, reactivarCuentaAdminAction } from "@/actions/adminCuentas"
import { COLOR_ESTADO_CUENTA, ETIQUETA_ESTADO_CUENTA, type EstadoCuentaTexto } from "@/lib/auth/etiquetasEstadoCuenta"

const MAX_MOTIVO = 500

// RN-CTA-11 (DEC-011): qué pasa al desactivar, para que la escuela lo sepa antes de confirmar.
const CONSECUENCIAS: Record<"ESTUDIANTE" | "EMPRESA", string[]> = {
    ESTUDIANTE: [
        "No podrá entrar y sus sesiones abiertas se cierran al instante.",
        "Sus postulaciones en proceso pasan a «Cancelada». Si lo habían seleccionado, se avisa a la empresa.",
        "Si había pedido su baja, se cancela el borrado de los 15 días.",
        "Recibe un correo; el motivo no se le muestra.",
    ],
    EMPRESA: [
        "No podrá entrar y sus sesiones abiertas se cierran al instante.",
        "Sus vacantes se cierran y sus candidatos en proceso reciben «La vacante se cerró», sin decir por qué.",
        "Recibe un correo; el motivo no se le muestra.",
    ],
}

interface EstadoCuentaAdminProps {
    usuarioId: number
    rol: "ESTUDIANTE" | "EMPRESA"
    estado: EstadoCuentaTexto
    cambioAt: string | null
    motivo: string | null
}

/** Ficha de la cuenta en el panel de la escuela: estado, último cambio, desactivar y reactivar (DEC-045). */
export default function EstadoCuentaAdmin({ usuarioId, rol, estado, cambioAt, motivo }: EstadoCuentaAdminProps) {
    const router = useRouter()
    const [abierto, setAbierto] = useState<"desactivar" | "reactivar" | null>(null)
    const [texto, setTexto] = useState("")
    const [pendiente, startTransition] = useTransition()

    const puedeDesactivar = estado === "ACTIVA" || estado === "BAJA_SOLICITADA"
    const desactivando = abierto === "desactivar"

    function confirmar() {
        startTransition(async () => {
            const res = desactivando
                ? await desactivarCuentaAction(usuarioId, texto)
                : await reactivarCuentaAdminAction(usuarioId, texto)
            if ("error" in res && res.error) {
                toast.error(res.error)
                return
            }
            toast.success(desactivando ? "Cuenta desactivada." : "Cuenta reactivada.")
            setAbierto(null)
            setTexto("")
            router.refresh()
        })
    }

    return (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-sm font-bold text-gray-900 mb-1">Estado de la cuenta</h2>
                    <span className={`inline-flex px-3 py-1 rounded-full border text-xs font-bold ${COLOR_ESTADO_CUENTA[estado]}`}>
                        {ETIQUETA_ESTADO_CUENTA[estado]}
                    </span>
                    {estado === "DESACTIVADA" && motivo && (
                        <p className="text-sm text-gray-600 mt-2"><span className="font-semibold">Motivo:</span> {motivo}</p>
                    )}
                    {cambioAt && <p className="text-xs text-gray-400 mt-1">Último cambio: {cambioAt}</p>}
                </div>
                <div className="flex gap-2">
                    {puedeDesactivar && (
                        <Button variant="destructive" onClick={() => setAbierto("desactivar")}>
                            <ShieldOff className="w-4 h-4 mr-2" /> Desactivar cuenta
                        </Button>
                    )}
                    {estado === "DESACTIVADA" && (
                        <Button onClick={() => setAbierto("reactivar")}>
                            <ShieldCheck className="w-4 h-4 mr-2" /> Reactivar cuenta
                        </Button>
                    )}
                </div>
            </div>

            <Dialog open={abierto !== null} onOpenChange={(open) => { if (!open && !pendiente) { setAbierto(null); setTexto("") } }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{desactivando ? "Desactivar cuenta" : "Reactivar cuenta"}</DialogTitle>
                        <DialogDescription>
                            {desactivando
                                ? "Esta acción es definitiva para sus procesos: lo que se cancele o se cierre no se recupera al reactivar."
                                : "Podrá volver a entrar. Lo que se canceló o se cerró al desactivarla sigue así."}
                        </DialogDescription>
                    </DialogHeader>
                    {desactivando && (
                        <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                            {CONSECUENCIAS[rol].map((linea) => <li key={linea}>{linea}</li>)}
                        </ul>
                    )}
                    <label className="text-sm font-semibold text-gray-700" htmlFor="motivo-estado-cuenta">
                        {desactivando ? "Motivo (obligatorio, solo lo ve la escuela)" : "Motivo (opcional)"}
                    </label>
                    <textarea
                        id="motivo-estado-cuenta"
                        value={texto}
                        maxLength={MAX_MOTIVO}
                        onChange={(e) => setTexto(e.target.value)}
                        rows={3}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <DialogFooter>
                        <Button variant="outline" disabled={pendiente} onClick={() => { setAbierto(null); setTexto("") }}>Cancelar</Button>
                        <Button
                            variant={desactivando ? "destructive" : "default"}
                            disabled={pendiente || (desactivando && !texto.trim())}
                            onClick={confirmar}
                        >
                            {pendiente && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            {desactivando ? "Sí, desactivar" : "Sí, reactivar"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </section>
    )
}
