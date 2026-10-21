# 04 · Postulación

Requisitos para postular, ventana de gracia, decisión de la empresa, reserva de plaza y cierre.

## Resumen

- El camino feliz funciona: el estudiante postula, la empresa abre el expediente, decide, y el
  estudiante ve el resultado.
- **"Aceptada" no es una decisión final**: crea una reserva de 3 días que el estudiante debe
  confirmar. Ni el estudiante ni la empresa lo entienden con claridad (HZ-33, P-POS-01).
- Pasados 5 minutos el estudiante **ya no puede retirarse** (HZ-43, P-POS-02).
- El único camino que resuelve una postulación es que la empresa, estando aprobada, decida a mano. Los
  demás la dejan "en proceso" para siempre (HZ-27).
- Aceptar a un candidato depende del chat y la comunidad (HZ-23).

## 1. Cómo funciona hoy

### 1.1 Requisitos para postular — `src/actions/postulaciones.ts:42-77`
1. Cuenta de estudiante verificada.
2. Estatus académico distinto de `INACTIVO` ⚠️ (contradice D-03, HZ-40).
3. Perfil al 100 % o haberlo completado alguna vez (`perfil_completado_at`). El 100 % se calcula en
   `src/lib/perfilEstudiante.ts`:

| Requisito | Peso |
|---|---|
| Base (cuenta creada) | 20 % |
| Ubicación y biografía | 20 % |
| Al menos una habilidad | 20 % |
| Foto de perfil | 15 % |
| CV | 15 % |
| Experiencia o proyecto | 10 % ⚠️ (HZ-09) |

4. La vacante es visible (ver `03-vacante.md`) y su proceso no ha concluido.
5. Una sola postulación por estudiante y vacante (restricción única en la base).
6. Si es vacante de estadía, se muestra un aviso sobre los trámites en Vinculación (D-03).

⚠️ HZ-09: la experiencia que el estudiante agrega hoy en `/perfil` se guarda en un modelo nuevo que
**no cuenta** para el 100 %; solo cuentan los proyectos o las experiencias del modelo anterior, que ya
no se puede editar.

### 1.2 Envío y ventana de gracia
- Se guarda una copia (snapshot) del perfil, del CV y de las condiciones de la vacante. La empresa ve
  esa copia aunque el estudiante cambie su perfil después.
- Durante **5 minutos** el estudiante puede editarla o cancelarla y la empresa todavía no la ve.
- Pasado ese tiempo **no puede retirarse ni volver a postular** a esa vacante (HZ-43).

### 1.3 Decisión de la empresa — `postulaciones.ts:436-700`, `src/lib/transicionesPostulacion.ts`

```mermaid
stateDiagram-v2
    [*] --> ENVIADA: estudiante postula
    ENVIADA --> CANCELADA: estudiante (solo 5 min)
    ENVIADA --> VISTA: empresa abre el expediente
    ENVIADA --> EN_REVISION
    VISTA --> EN_REVISION
    ENVIADA --> ACEPTADA
    VISTA --> ACEPTADA
    EN_REVISION --> ACEPTADA
    ENVIADA --> RECHAZADA
    VISTA --> RECHAZADA
    EN_REVISION --> RECHAZADA: empresa, o cierre automático (cron)
    ACEPTADA --> [*]
    RECHAZADA --> [*]
    CANCELADA --> [*]
```

- Solo una empresa `APROBADA` cambia estados; se exige un **mensaje al estudiante** en todos los
  cambios (el formulario no lo marca como obligatorio, HZ-13).
- `ACEPTADA`, `RECHAZADA` y `CANCELADA` son finales.
- Cada decisión (en revisión, aceptada, rechazada) crea un evento de historial, una notificación en
  la app para el estudiante y un correo en la cola (HZ-02). Pasar a `VISTA` solo registra el evento.

### 1.4 Reserva de plaza ⚫ Se retira (DEC-024) — `src/lib/postulaciones/seleccionarCandidato.ts`, `responderOfertaPlaza.ts`
> Funcionalidad introducida en `9aae903` (2026-09-22). Se documenta tal como existe para referencia;
> el PM decidió retirarla: "Seleccionada" es el final dentro de Joby y la contratación se coordina
> fuera de la app. El código se deja de usar, no se borra (DEC-001).

Cómo funciona hoy (verificado 2026-10-20):
- La vacante tiene un número de plazas (1–99, `vacanteForm.ts:40`), que el estudiante ve como "N plazas
  disponibles" (`ModalDetalleVacante.tsx:106`).
- Una reserva vigente cuenta contra el cupo: si las reservas vigentes más las confirmadas llegan al
  total, la empresa no puede aceptar a nadie más ("Capacidad agotada", `seleccionarCandidato.ts:146-153`;
  `transaccion.ts:76-81`).
- La vacante **sigue abierta** mientras haya reservas; solo se cierra sola cuando las **confirmadas**
  llegan al total (`responderOfertaPlaza.ts:122-130`), y entonces el sistema rechaza al resto.
- Declinar o dejar vencer la reserva **libera la plaza** y avisa a la empresa; la postulación sigue
  `ACEPTADA` ("Seleccionada").
- Una vacante con postulaciones no se puede eliminar, solo cerrar (`vacantes.ts:452-466`).

Al pasar a `ACEPTADA`:
1. Se crea una **reserva** (`RESERVADA`) que vence en **3 días**.
2. Se crean perfiles de comunidad del estudiante y la empresa (la empresa con perfil público) y una
   **invitación de chat** (HZ-23).
3. El estudiante ve un banner para **confirmar** o **declinar**.

| Resultado | Reserva | Postulación | Qué ve cada lado |
|---|---|---|---|
| Confirma | `CONFIRMADA` | `ACEPTADA` | Plaza ocupada. Si se llenan todas, la vacante se cierra (cupo cubierto) |
| Declina | `DECLINADA` | **sigue `ACEPTADA`** | Estudiante: "Seleccionada" + "Oferta declinada". Empresa: solo una notificación |
| No responde | `VENCIDA` (cron o al intentar responder tarde) | **sigue `ACEPTADA`** | Sin aviso al estudiante |

⚠️ La tabla de candidatos de la empresa **no muestra** el estado de la reserva, y la app móvil no
permite confirmarla (HZ-33).

### 1.5 Lo que ve el estudiante — `src/app/(dashboard)/mis-postulaciones`
Pestañas por estado, historial de eventos, banner de reserva. Las `RECHAZADA` y `CANCELADA` se ocultan
a los 30 días (D-06). ⚠️ Recibe en el navegador la nota interna de la empresa y datos privados de la
empresa (HZ-04). ⚠️ La paginación puede dejar pestañas vacías (HZ-15).

## 2. Reglas

### RN-POS-01 · Cualquier estudiante verificado puede postular, sin importar su estatus académico (D-03)
Decisión: 🟢 Aprobada en cuanto al estatus (DEC-013: se elimina `INACTIVO`) · ❓ perfil mínimo (P-POS-03) · Código: ❌ No cumple (bloquea `INACTIVO`, HZ-40)

### RN-POS-02 · Para postular se exige un perfil mínimo definido
Decisión: ❓ Abierta (P-POS-03) · Código: 🟠 Exige 100 % con foto y experiencia/proyecto; la experiencia nueva no cuenta (HZ-09)

### RN-POS-03 · Un estudiante postula una sola vez por vacante
Decisión: 🟡 Por ratificar · ❓ volver a postular tras retirarse (P-POS-02) · Código: ✅ Cumple

### RN-POS-04 · El estudiante puede retirar su postulación mientras no esté resuelta
Decisión: ❓ Abierta (P-POS-02) · Código: ❌ No cumple (solo 5 min, HZ-43)

### RN-POS-05 · La empresa ve la postulación tal como se envió (snapshot)
Decisión: 🟡 Por ratificar (D-06) · ❓ P-POS-08 · Código: ✅ Cumple

### RN-POS-06 · Solo una empresa aprobada selecciona; en correcciones también marca EN_REVISION, rechaza y concluye
Decisión: 🟢 Aprobada (DEC-019, DEC-029) · Código: 🟠 Hoy solo la empresa aprobada cambia estados; en correcciones no puede rechazar ni concluir
- Seleccionar exige APROBADA.
- En REQUIERE_CAMBIOS, después de haber estado aprobada: EN_REVISION, rechazar y "Cerrar vacante" (DEC-033).
- En PENDIENTE tras reenviar sus correcciones: solo ve (DEC-029).
- Detalle por estado de la empresa en RN-EMP-07.

### RN-POS-07 · ACEPTADA, RECHAZADA y CANCELADA son estados finales
Decisión: 🟡 Por ratificar (regla "D09" de `ANALISIS_FLUJO_POSTULACION_CHAT_VACANTES.md`) · Código: ✅ Cumple

### RN-POS-08 · "Seleccionada" (ACEPTADA) es el estado final dentro de Joby: la empresa quiere continuar con el estudiante
Decisión: 🟢 Aprobada (DEC-024, DEC-030) · Código: ❌ Hoy crea una reserva que el estudiante debe confirmar, avisa "¡Felicidades! Has sido seleccionado/a" y crea una experiencia laboral (HZ-61)
- **Dado** una postulación en proceso
- **Cuando** la empresa la selecciona escribiendo su mensaje al estudiante (obligatorio)
- **Entonces** queda ACEPTADA ("Seleccionada") sin reserva, confirmación ni vencimiento
- **Y** el estudiante recibe el aviso "La empresa quiere continuar contigo y te contactará para los
  siguientes pasos" junto con el mensaje de la empresa (entrevista, pruebas u oferta)
- Entrevistas, pruebas, oferta y contratación se coordinan fuera de la app; si al final no lo contrata,
  nada cambia en Joby
- El modal de la empresa advierte: "Selecciona a quien quieras contactar para seguir el proceso fuera de
  Joby. Es definitivo."
- Seleccionar no crea una experiencia laboral en el perfil del estudiante
- Los estados visibles para el estudiante siguen siendo Enviada, Vista, En revisión, Seleccionada y No
  seleccionada (P-POS-05)
- Mientras la empresa no cierre la vacante, puede seleccionar a más candidatos
- **Cuando** la empresa presiona "Cerrar vacante" (antes "Concluir selección", DEC-033)
- **Entonces** la vacante se cierra y los pendientes pasan a RECHAZADA ("No seleccionada") con aviso, en el momento

### RN-POS-09 · Ambos lados ven el mismo estado final de la postulación
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (la empresa no ve reservas declinadas o vencidas, HZ-33; se resuelve al retirar las plazas, DEC-024)

### RN-POS-10 · Toda postulación termina con una respuesta para el estudiante
Decisión: 🟢 Aprobada (empresa: DEC-019, DEC-023, DEC-026 · vacante cerrada o vencida: DEC-031, DEC-033) · Código: ❌ No cumple (HZ-27)
Ningún evento (pausa, vencimiento, cierre, suspensión de la empresa) deja una postulación "en
proceso" sin plazo.

### RN-POS-11 · El mensaje al estudiante es obligatorio al seleccionar; en los demás cambios, <obligatorio | opcional>
Decisión: 🟢 al seleccionar (DEC-030) · ❓ EN_REVISION y rechazo (P-POS-04) · Código: 🟠 El servidor lo exige en todos los cambios; el formulario no (HZ-13)

### RN-POS-12 · El estudiante nunca ve las notas internas ni datos privados de la empresa
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (HZ-04)

### RN-POS-13 · Aceptar a un candidato no depende de funciones extra (chat, comunidad)
Decisión: ❓ Abierta (P-POS-07, P-GEN-02) · Código: ❌ No cumple (HZ-23)

### RN-POS-14 · Las postulaciones terminadas se ocultan al estudiante a los 30 días (D-06)
Decisión: 🟡 Por ratificar (D-06) · ❓ P-POS-06 · Código: 🟠 Solo en web; la API móvil devuelve todo

## 3. Preguntas abiertas de este dominio

P-POS-01 a P-POS-10 en [`preguntas-abiertas.md`](preguntas-abiertas.md#postulación).

## 4. Hallazgos relacionados

HZ-04, HZ-09, HZ-13, HZ-15, HZ-16, HZ-23, HZ-27, HZ-33, HZ-40, HZ-43, HZ-61 en [`hallazgos.md`](hallazgos.md).
