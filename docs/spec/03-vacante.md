# 03 · Vacante

Creación, publicación, pausa, vencimiento, cierre y eliminación de vacantes.

## Resumen

- Crear vacantes exige empresa `APROBADA` (correcto).
- Hay **dos acciones de cierre** con efectos distintos y poco claros para la empresa (P-VAC-01).
- El vencimiento por fecha límite solo se registra cuando la empresa abre su panel (HZ-12).
- **Ningún cierre avisa a los postulantes**, y el único que los resuelve depende de un cron que no
  corre (HZ-02, HZ-27).

## 1. Cómo funciona hoy

### 1.1 Datos de una vacante — `src/lib/vacanteForm.ts`, `src/actions/vacantes.ts`
Título (5–100), descripción (mín. 20), tipo de contrato (`ESTADIA`, `MEDIO_TIEMPO`,
`TIEMPO_COMPLETO`), modalidad (`PRESENCIAL`, `HIBRIDO`, `REMOTO`), estado y municipio, horario,
habilidades e idiomas requeridos, sueldo mínimo y máximo opcionales, **plazas** (1–99) y **fecha
límite** (mínimo mañana).

### 1.2 Estados y transiciones

| Origen → Destino | Quién | Condición | Efecto en postulaciones |
|---|---|---|---|
| (nueva) → `ABIERTA` | Empresa aprobada | Validada en servidor (`vacantes.ts:160`) | — |
| `ABIERTA` → `PAUSADA` | Empresa (cualquier estado) | — | Ninguno; siguen evaluables |
| `PAUSADA` → `ABIERTA` | Empresa aprobada | No concluida y fecha vigente | — |
| `ABIERTA`/`PAUSADA` → `VENCIDA` | Automático, **solo al abrir `/empresa/vacantes`** | Pasó la fecha límite | Ninguno (HZ-12) |
| `ABIERTA`/`PAUSADA`/`VENCIDA` → `ABIERTA` (extender) | Empresa aprobada | No `CERRADA` ni concluida | — |
| → `CERRADA` ("Cerrar recepción") | Empresa (cualquier estado) | — | Ninguno; siguen evaluables. **Irreversible** |
| → `CERRADA` + concluida ("Concluir selección") | Empresa aprobada | — | Crea un trabajo que rechaza a los pendientes **vía cron** (HZ-02) |
| → `CERRADA` + concluida (`CUPO_CUBIERTO`) | Automático | Las plazas confirmadas llegan al total | Igual que concluir. ⚫ Se retira (DEC-024, DEC-025) |
| `ABIERTA` → `PAUSADA` | Admin al suspender la empresa | — | Ninguno |
| `CERRADA` por cupo → reabierta | Automático | Un estudiante confirmado se da de baja | Cancela el trabajo de cierre. ⚫ Se retira (DEC-024) |

### 1.3 Visibilidad para estudiantes — `src/lib/vacanteEstatus.ts:23-29`
Una vacante es visible y acepta postulaciones si está `ABIERTA`, la empresa está `APROBADA` y la
fecha límite no pasó. ⚠️ El catálogo compara contra la hora actual y la acción de postular contra el
día completo; con el servidor en UTC, la vacante desaparece del catálogo antes de terminar el día en
Chetumal (HZ-12, P-GEN-03).

⚠️ Hay vacantes visibles fuera del catálogo aunque la empresa no esté aprobada: recomendaciones,
perfil público de empresa y comunidad (HZ-29, HZ-30).

### 1.4 Editar — `vacantes.ts:205-271`
Solo en `ABIERTA` o `PAUSADA` sin concluir. Si ya tiene postulantes no se puede cambiar el tipo de
contrato ni bajar las plazas por debajo de las ocupadas. No avisa a los postulantes (conservan el
snapshot de las condiciones originales). ⚠️ No exige empresa aprobada (HZ-42).

### 1.5 Eliminar — `vacantes.ts:444-490`
Solo si no tiene postulaciones, reservas, conversaciones, publicaciones ni notificaciones
relacionadas. Si tiene historial, la única salida es cerrarla.

## 2. Reglas

### RN-VAC-01 · Solo una empresa aprobada crea, reabre o extiende vacantes
Decisión: 🟡 Por ratificar · Código: ✅ Cumple

### RN-VAC-02 · Una vacante recibe postulaciones solo si está abierta, vigente y su empresa aprobada
Decisión: 🟡 Por ratificar · Código: 🟠 Parcial (fuera del catálogo se muestran vacantes de empresas no aprobadas, HZ-29, HZ-30)

### RN-VAC-03 · Las vacantes se pueden explorar sin cuenta; postular exige sesión (D-01)
Decisión: 🟡 Por ratificar (D-01) · ❓ P-VAC-06 · Código: ✅ Cumple

### RN-VAC-04 · Una vacante vence al terminar el día de su fecha límite (hora de Chetumal)
Decisión: ❓ Abierta (P-GEN-03) · Código: 🟠 Parcial (vencimiento perezoso y desfase de zona horaria, HZ-12)

### RN-VAC-05 · Pausar una vacante detiene las postulaciones nuevas sin afectar las existentes
Decisión: 🟡 Por ratificar (Fase 3) · ❓ aviso al estudiante (P-NOT-03) · Código: ✅ Cumple

### RN-VAC-06 · Cerrar una vacante resuelve a todos los postulantes pendientes y les avisa
Decisión: ❓ Abierta (P-VAC-01, P-VAC-02) · Código: ❌ No cumple
Hoy "cerrar recepción" no resuelve a nadie y "concluir selección" depende del cron (HZ-02, HZ-27).

### RN-VAC-07 · Una vacante con postulaciones pendientes no queda abierta indefinidamente
Decisión: ❓ Abierta (P-VAC-02) · Código: ⬜ No existe (HZ-27)

### RN-VAC-08 · Una vacante con historial no se elimina, solo se cierra
Decisión: 🟡 Por ratificar (Fase 3) · ❓ P-VAC-04 · Código: ✅ Cumple

### RN-VAC-09 · Editar una vacante con postulantes no cambia lo que aceptaron al postular
Decisión: 🟡 Por ratificar (snapshot, D-06) · ❓ qué campos y si se avisa (P-VAC-03) · Código: 🟠 Parcial (no exige empresa aprobada, HZ-42)

### RN-VAC-10 · Cuando se cubren todas las plazas, la vacante se cierra sola
Decisión: ⚫ Retirada (DEC-024, DEC-025) · Código: 🟠 Hoy existe; se deja de usar
La vacante ya no tiene número de plazas ni se cierra por cupo; la empresa cierra con "Concluir
selección".

## 3. Preguntas abiertas de este dominio

P-VAC-01 a P-VAC-06 en [`preguntas-abiertas.md`](preguntas-abiertas.md#vacante).

## 4. Hallazgos relacionados

HZ-02, HZ-12, HZ-27, HZ-29, HZ-30, HZ-42 en [`hallazgos.md`](hallazgos.md).
