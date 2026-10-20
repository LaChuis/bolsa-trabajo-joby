# Registro de decisiones

Cada decisión de producto o de proceso queda aquí: qué se decidió, quién, cuándo y por qué. Las
decisiones no se borran; si cambian, se agrega una nueva que reemplaza a la anterior.

## Formato

```md
### DEC-NNN · Título
- **Fecha:** AAAA-MM-DD · **Decidió:** <rol> · **Estado:** Vigente | Reemplazada por DEC-NNN
- **Pregunta:** P-… (si aplica)
- **Decisión:** <qué se eligió>
- **Motivo:** <por qué>
- **Alternativas descartadas:** <cuáles y por qué>
- **Reglas afectadas:** RN-…
```

## Decisiones vigentes

### DEC-001 · Pausar el refactor de Fase 2 hasta completar el producto
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Decisión:** el refactor de Fase 2 (trío CV pendiente) se pausa hasta que el producto esté
  completo. La prioridad es terminar las tareas principales con el mínimo de bugs.
- **Motivo:** el MVP necesita estabilidad antes que mejoras internas.
- **Referencia:** `ESTADO-REFACTOR.md`.

### DEC-002 · Adoptar Spec-Driven Development ligero con `docs/spec/` como fuente de verdad
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Decisión:** las reglas de negocio viven en `docs/spec/` con IDs (`RN-…`, `P-…`, `HZ-…`). Cada
  ticket y cada MR referencian el ID que implementan. No se usa el flujo completo PRD → tech spec →
  tareas por feature.
- **Motivo:** avanzar rápido con el equipo sin perder el control de las reglas.
- **Alternativas descartadas:** flujo completo de `.claude/commands` (create-prd, create-techspec,
  create-tasks) por ser lento para el volumen de cambios.

### DEC-003 · Los tickets se gestionan en Jira, proyecto KAN
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Decisión:** los tickets derivados del spec se crean en `bolsa-trabajo.atlassian.net`, proyecto
  **KAN**. La estructura de épicas queda pendiente (P-GEN-01).

## Acuerdos heredados por ratificar

Acuerdos registrados en `LINEA_BASE_UX.md` como "Confirmado por quien solicita la mejora". El PM debe
confirmarlos, modificarlos o retirarlos. Mientras tanto, las reglas que se basan en ellos están en
🟡 Por ratificar.

| Acuerdo | Resumen | Reglas | Pregunta para ratificar |
|---|---|---|---|
| D-01 | Catálogo público; sesión para postular; conservar la intención de postular durante registro y verificación | RN-VAC-03, RN-CTA-16 | P-VAC-06, P-CTA-09 |
| D-02 | Estudiantes y egresados usan el correo `@utchetumal.edu.mx` y matrícula | RN-CTA-01 | P-CTA-01 |
| D-03 | Cualquier estudiante verificado puede postular, sin bloqueo por estatus; aviso de trámites en estadías | RN-POS-01 | P-POS-03, P-POS-10 |
| D-04 | Verificación de empresas con CSF privada y temporal; razón social, RFC, ubicación, contacto autorizado | RN-EMP-03, RN-EMP-12 | P-EMP-01, P-EMP-09 |
| D-05 | Matriz de estados de la empresa; edición solo en SIN_ENVIAR, PENDIENTE y REQUIERE_CAMBIOS | RN-EMP-04, RN-EMP-11 | P-EMP-02, P-ADM-02 |
| D-06 | Gracia de 5 min; mensajes de 1000 caracteres; ocultar terminadas a 30 días; snapshot de CV y perfil | RN-POS-04, RN-POS-05, RN-POS-14 | P-POS-02, P-POS-06, P-POS-08 |
| D-07 | Solo cifras verificables en portada; testimonios diferidos | — | ⚪ Fuera del núcleo |
| D-08 | Formulario de ayuda conectado a notificaciones de admin | — | ⚪ Fuera del núcleo |
| D-09 | Roles ADMIN y SUPERADMIN con matriz de permisos | RN-ADM-02 | P-ADM-04 |
| Fase 3 | PAUSADA y VENCIDA solo bloquean postulaciones nuevas; "cerrar recepción" y "concluir selección" separados; reservas confirmables tras concluir o suspender | RN-VAC-05, RN-VAC-06 | P-VAC-01, P-EMP-03, P-POS-01 |
