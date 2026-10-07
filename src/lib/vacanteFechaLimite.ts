/** Fecha local YYYY-MM-DD del día siguiente a hoy (mínimo para cierre de vacante). */
export function getMinimaFechaCierreVacanteString(): string {
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    t.setDate(t.getDate() + 1)
    const y = t.getFullYear()
    const m = String(t.getMonth() + 1).padStart(2, "0")
    const d = String(t.getDate()).padStart(2, "0")
    return `${y}-${m}-${d}`
}

export function parseFechaLimiteVacanteToLocalDate(isoDate: string): Date {
    const [y, m, d] = isoDate.split("-").map(Number)
    return new Date(y, m - 1, d)
}

/** Comprueba que YYYY-MM-DD sea una fecha de calendario real (sin rodamiento). */
export function esFechaCalendarioReal(isoDate: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false
    const [y, m, d] = isoDate.split("-").map(Number)
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false
    const reconstruida = new Date(y, m - 1, d)
    return (
        reconstruida.getFullYear() === y &&
        reconstruida.getMonth() === m - 1 &&
        reconstruida.getDate() === d
    )
}

/** La fecha elegida debe ser real y como mínimo mañana (hoy y antes no válidos). */
export function esFechaCierreVacanteValida(isoDate: string): boolean {
    if (!isoDate || !esFechaCalendarioReal(isoDate)) return false
    const picked = parseFechaLimiteVacanteToLocalDate(isoDate)
    picked.setHours(0, 0, 0, 0)
    const tomorrow = new Date()
    tomorrow.setHours(0, 0, 0, 0)
    tomorrow.setDate(tomorrow.getDate() + 1)
    return picked.getTime() >= tomorrow.getTime()
}
