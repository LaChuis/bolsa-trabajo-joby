"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { IdCard, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { corregirMatriculaAction } from "@/actions/adminCuentas"

const MAX_MOTIVO = 500

type Correccion = { id: number; fecha: string; admin: string; anterior: string; nueva: string; motivo: string }

interface CorregirMatriculaAdminProps {
    estudianteId: number
    matricula: string
    historial: Correccion[]
}

/**
 * RN-CTA-20 (DEC-013): en la ficha del estudiante, la escuela corrige la matrícula con un motivo.
 * Debajo, quién la cambió, cuándo y por qué (RN-ADM-07).
 */
export default function CorregirMatriculaAdmin({ estudianteId, matricula, historial }: CorregirMatriculaAdminProps) {
    const router = useRouter()
    const [abierto, setAbierto] = useState(false)
    const [nueva, setNueva] = useState("")
    const [motivo, setMotivo] = useState("")
    const [pendiente, startTransition] = useTransition()

    const valida = /^\d{10}$/.test(nueva.trim()) && nueva.trim() !== matricula
    const cerrar = () => { setAbierto(false); setNueva(""); setMotivo("") }

    function confirmar() {
        startTransition(async () => {
            const res = await corregirMatriculaAction(estudianteId, nueva, motivo)
            if ("error" in res && res.error) {
                toast.error(res.error)
                return
            }
            toast.success("Matrícula corregida.")
            cerrar()
            router.refresh()
        })
    }

    return (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-sm font-bold text-gray-900 mb-1">Matrícula</h2>
                    <p className="text-lg font-semibold text-gray-800 tracking-wide">{matricula}</p>
                    <p className="text-xs text-gray-400 mt-1">El estudiante no puede cambiarla; solo la escuela la corrige.</p>
                </div>
                <Button variant="outline" onClick={() => setAbierto(true)}>
                    <IdCard className="w-4 h-4 mr-2" /> Corregir matrícula
                </Button>
            </div>

            {historial.length > 0 && (
                <div className="mt-5 border-t border-gray-100 pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">Correcciones</h3>
                    <ul className="space-y-2">
                        {historial.map((c) => (
                            <li key={c.id} className="text-sm text-gray-700">
                                <span className="font-semibold">{c.anterior} → {c.nueva}</span>
                                <span className="text-gray-500"> · {c.fecha} · {c.admin}</span>
                                {c.motivo && <p className="text-xs text-gray-500 mt-0.5">Motivo: {c.motivo}</p>}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <Dialog open={abierto} onOpenChange={(open) => { if (!open && !pendiente) cerrar() }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Corregir matrícula</DialogTitle>
                        <DialogDescription>
                            Úsalo para un error de captura o una matrícula usurpada. Queda registrado quién la cambió y por qué,
                            y el estudiante recibe un correo con la nueva, sin el motivo.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="text-sm font-semibold text-gray-700" htmlFor="matricula-nueva">Matrícula nueva (10 números)</label>
                    <input
                        id="matricula-nueva"
                        value={nueva}
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="off"
                        onChange={(e) => setNueva(e.target.value.replace(/\D/g, ""))}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <label className="text-sm font-semibold text-gray-700" htmlFor="motivo-matricula">Motivo (obligatorio, solo lo ve la escuela)</label>
                    <textarea
                        id="motivo-matricula"
                        value={motivo}
                        maxLength={MAX_MOTIVO}
                        onChange={(e) => setMotivo(e.target.value)}
                        rows={3}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <DialogFooter>
                        <Button variant="outline" disabled={pendiente} onClick={cerrar}>Cancelar</Button>
                        <Button disabled={pendiente || !valida || !motivo.trim()} onClick={confirmar}>
                            {pendiente && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Guardar matrícula
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </section>
    )
}
