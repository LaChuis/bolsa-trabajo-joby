# Tech Spec · KAN-50 · Cerrar una vacante le da respuesta a todos sus candidatos

## Executive Summary

`cerrarVacanteAction` reemplaza a la acción de «Cerrar recepción» y a `concluirSeleccionVacanteAction`.
Cierra y concluye la vacante y responde a todos los pendientes en la misma transacción, también a los que
siguen en su gracia. La respuesta por candidato sale del trabajo de cierre a una función compartida, así
la acción y el trabajo escriben lo mismo. El modal de la empresa deja un solo botón con su confirmación.
Sin cambios en la base.

## System Architecture

### Component Overview

| Módulo | Cambio |
|---|---|
| `src/lib/postulaciones/cierreVacante.ts` (nuevo) | Causas y textos (`resolucionDeCierre`), `resolverCandidaturaPorCierre` (una candidatura) y `responderPendientesAlCerrar` (todas las pendientes de una vacante) |
| `src/lib/trabajos/procesarCierreVacante.ts` | Usa `resolucionDeCierre` y `resolverCandidaturaPorCierre` con `respetarGracia`; reexporta sus constantes |
| `src/actions/vacantes.ts` | `cerrarVacanteAction` nueva; se quitan la anterior y `concluirSeleccionVacanteAction` |
| `src/components/empresa/DetalleVacanteModal.tsx` | Sin «Cerrar recepción»; «Cerrar vacante» con confirmación; prop `puedeCerrarVacante` |
| `src/components/empresa/VacantesClient.tsx` | Pasa `puedeCerrarVacante` |
| `src/lib/tareaDiaria/colas.ts` | Solo el comentario: «Cerrar vacante» ya no encola |

### Flujo de «Cerrar vacante»

```
conEmpresa: bloquea la cuenta y la Empresa → exige APROBADA
  └─ bloquea la Vacante propia → si ya está concluida, termina
     └─ marca CERRADA + procesoConcluidoAt + CANCELADA_EMPRESA (CAS)
        └─ responderPendientesAlCerrar:
             ids pendientes → FOR UPDATE ordenado → relee pendientes con su estudiante
             └─ por cada una: RECHAZADA (CAS sin condición de gracia), evento, campana, bandeja, correo en la cola,
                vence sus solicitudes de contacto
revalida las rutas de la empresa y del estudiante después de confirmar
```

El orden de bloqueos es el de siempre (cuenta → Empresa → Vacante → Postulación), igual que seleccionar y
que el trabajo de cierre.

## Implementation Design

### Core Interfaces

```ts
// src/lib/postulaciones/cierreVacante.ts
export const CAUSA_CIERRE_EMPRESA = "CANCELADA_EMPRESA";
export const CAUSA_EMPRESA_DESACTIVADA = "EMPRESA_DESACTIVADA";
export function resolucionDeCierre(vacante): ResolucionCierre;
export async function resolverCandidaturaPorCierre(tx, { vacante, post, resolucion, ahora, respetarGracia }): Promise<void>;
export async function responderPendientesAlCerrar(tx, vacante, ahora): Promise<number>;
```

- `resolverCandidaturaPorCierre` es, consulta por consulta, lo que el trabajo de cierre hacía por cada
  candidatura. Con `respetarGracia` el CAS lleva `editableHasta <= ahora`, como antes.
- `responderPendientesAlCerrar` no respeta la gracia (DEC-067) y devuelve cuántas respondió.

### Mensajes

Los textos al estudiante son los de `CANCELADA_EMPRESA` de siempre. Los de la empresa son provisionales:
la confirmación, «Vacante cerrada. N candidatos recibieron «No seleccionada».» y «La vacante ya estaba
cerrada.».

## Testing Approach

### Unit Tests

- `src/lib/postulaciones/cierreVacante.test.ts`: bloquea y relee; responde a todas, también a la que está en
  gracia (el CAS no pide que termine); mensaje, campana, bandeja, correo y solicitudes; cuenta borrada sin
  avisos; lo que cambió antes del bloqueo no se toca; sin pendientes no bloquea; un CAS fallido lanza el
  error (RN-VAC-06, RN-POS-10).
- `src/actions/vacantes.test.ts`: exige empresa aprobada; bloqueos y CAS; llama a
  `responderPendientesAlCerrar` con la vacante marcada y el mismo instante, antes de confirmar; sin
  `TrabajoCierre`; mensajes con 0, 1 y N; cerrar otra vez no cambia nada; si responder falla, se deshace todo.
- `src/components/empresa/DetalleVacanteModal.test.tsx`: sin «Cerrar recepción» ni «Concluir selección»;
  la confirmación explica que es definitivo y qué reciben los pendientes; también en una vacante con la
  recepción cerrada; sin permiso no aparece.
- `src/lib/trabajos/procesarCierreVacante.test.ts`: sin cambios (44 pruebas): el trabajo hace lo mismo.

### Integration Tests

`concurrencia.integration.test.ts` contra PostgreSQL:

- dos cierres a la vez responden una sola vez a cada candidato, también al que está en gracia, sin
  `TrabajoCierre`;
- una suspensión confirmada antes del cierre lo rechaza;
- cierre contra selección respeta el orden de los bloqueos en los dos sentidos;
- después de cerrar no se puede revisar, rechazar ni marcar vista;
- el cierre responde al momento con los mensajes de la empresa y conserva lo seleccionado, sus ofertas y las
  plazas confirmadas.

Se quitaron las dos pruebas de «Cerrar recepción», que ya no existe.

### E2E Tests

Revisión manual en `npm run dev` con una base temporal: la empresa cierra una vacante con un candidato en
gracia; el estudiante ve «No seleccionada» con el mensaje y la vacante sale del catálogo.

## Technical Considerations

### Key Decisions

- **Reutilizar el trabajo de cierre por candidatura, no por lotes:** las pruebas del trabajo siguen igual y no
  hay dos implementaciones de la misma respuesta.
- **Sin `TrabajoCierre` al cerrar:** todo queda respondido en la transacción; la causa `CANCELADA_EMPRESA`
  sigue en el trabajo solo para los trabajos encolados antes de este cambio.
- **Solo empresa aprobada:** es la regla de hoy de «Concluir selección»; el ticket 12 define las demás.

### Known Risks

- Cada candidatura son unas 7 consultas dentro de una transacción de 20 s como máximo. A la escala de la UT
  sobra; con cientos de pendientes en una vacante habría que pasar a escritura por lotes.
- Una empresa en correcciones ya no puede cerrar (antes podía «Cerrar recepción»); puede pausar. Lo resuelve
  el ticket 12.
- El correo al estudiante sale de la cola con la tarea diaria hasta el ticket 4; la campana es al momento.

### Standards Compliance

- `services.md`: una sola acción del servidor con su transacción; la lógica de dominio en `src/lib`.
- `spec.md`: pruebas con «RN-VAC-06» y «RN-POS-10»; spec actualizado en el mismo MR.
- `git.md`: Conventional Commits, sin atribución.
