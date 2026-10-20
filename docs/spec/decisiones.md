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

### DEC-004 · Estudiantes y egresados se registran con el correo institucional
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-01 (ratifica D-02)
- **Decisión:** estudiantes y egresados usan `@utchetumal.edu.mx`; no se acepta correo personal.
- **Motivo:** el correo institucional es la prueba de que la persona pertenece a la UT; validar
  egresados a mano agrega trabajo a la escuela.
- **Alternativas descartadas:** correo personal para egresados validado por la escuela.
- **Pendiente:** confirmar con Vinculación si la UT desactiva los correos de egresados.
- **Reglas afectadas:** RN-CTA-01.

### DEC-005 · Las empresas se registran con correo de cualquier dominio
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-02
- **Decisión:** se acepta cualquier correo válido, incluidos Gmail y Hotmail.
- **Motivo:** muchos negocios de Chetumal no tienen dominio propio; la verificación real la da la
  CSF que revisa el admin antes de aprobar.
- **Alternativas descartadas:** solo dominios corporativos (deja fuera a negocios pequeños).
- **Reglas afectadas:** RN-CTA-02, RN-EMP-02. Corrige HZ-01.

### DEC-006 · Los registros sin verificar se eliminan a los 7 días
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-03
- **Decisión:** una cuenta que no verificó su correo se elimina 7 días después.
- **Motivo:** no guardar datos personales de quien no terminó el registro.
- **Alternativas descartadas:** 30 días; no eliminar nunca.
- **Detalle (2026-10-20):** el plazo se cuenta desde el último código enviado. Requiere la tarea
  automática diaria (HZ-02).
- **Reglas afectadas:** RN-CTA-05. Corrige HZ-38.

### DEC-007 · Política de sesión e intentos
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-07
- **Decisión:** la sesión dura 7 días; el código de verificación admite 5 intentos fallidos (después
  hay que pedir otro); 10 intentos fallidos de login en 15 minutos bloquean el login 15 minutos;
  cambiar o restablecer la contraseña cierra la sesión en todos los dispositivos.
- **Motivo:** impedir que se adivinen códigos o contraseñas y poder sacar a quien tenga una sesión
  robada u olvidada.
- **Alternativas descartadas:** sesión de 24 horas (obliga a entrar a diario); dejarlo como hoy.
- **Detalle (2026-10-20):** el bloqueo de login tiene dos niveles, según la práctica de NIST y OWASP:
  cuenta + conexión (10 fallos en 15 min → espera de 15 min) y cuenta desde cualquier conexión
  (30 fallos en 1 hora → bloqueo de 1 hora y correo al dueño; restablecer la contraseña lo quita). No
  se bloquea una conexión completa porque en el campus muchos alumnos comparten la misma IP.
- **Reglas afectadas:** RN-CTA-04, RN-CTA-14, RN-CTA-17, RN-CTA-18. Corrige HZ-06, HZ-11 y la parte
  de sesiones de HZ-32.

### DEC-008 · Quien se registra para postularse completa primero su perfil
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-09 (ratifica D-01 en lo relativo al retorno)
- **Decisión:** después de verificar su cuenta, el estudiante va a completar su perfil con un aviso
  de la vacante que eligió; al terminar, la app lo regresa a esa vacante.
- **Motivo:** es el camino más corto y no pierde la vacante.
- **Alternativas descartadas:** vacante primero; dejarlo como hoy (se pierde la vacante).
- **Reglas afectadas:** RN-CTA-16. Corrige HZ-39.

### DEC-009 · La baja del estudiante cancela y conserva sus postulaciones; al borrado se anonimizan
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-05
- **Decisión:** al darse de baja, sus postulaciones en proceso pasan a CANCELADA con el motivo "el
  estudiante se dio de baja" y la empresa conserva el historial. Si tenía una plaza, se libera y se
  avisa a la empresa (como hoy). Al borrado definitivo (día 15) las postulaciones se conservan sin
  datos personales ("Estudiante dado de baja", sin nombre ni CV).
- **Motivo:** la empresa no pierde el registro de candidatos que evaluó; el estudiante puede
  arrepentirse durante el plazo; al final se cumple la eliminación de sus datos.
- **Alternativas descartadas:** anonimizar desde el primer día (no se puede deshacer al reactivar);
  borrarlas (hoy).
- **Reglas afectadas:** RN-CTA-12. Corrige HZ-31; relacionado con HZ-37 y HZ-41.

### DEC-010 · No se reactivan cuentas después de los 15 días
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-10
- **Decisión:** el estudiante puede reactivar su cuenta durante 15 días; el día 15 se borra
  definitivamente (perfil, CV, fotos) y para volver debe registrarse de nuevo.
- **Motivo:** es lo que la pantalla ya promete y evita guardar datos de quien pidió irse.
- **Alternativas descartadas:** suspensión indefinida.
- **Reglas afectadas:** RN-CTA-19. Requiere la tarea automática diaria (HZ-02) y que el borrado no
  falle por relaciones (HZ-37).

### DEC-011 · La escuela puede desactivar cuentas, y desactivar es completo
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-04
- **Decisión:** la escuela puede desactivar cuentas de estudiantes y empresas. Una cuenta desactivada
  no puede entrar, sus sesiones se cortan al instante, su perfil deja de verse y sus procesos se
  cierran con aviso (estudiante: postulaciones en proceso a CANCELADA y plazas liberadas con aviso;
  empresa: vacantes cerradas y postulantes con respuesta). La escuela puede reactivarla; lo cancelado
  sigue cancelado.
- **Motivo:** la escuela necesita poder sacar a alguien (fraude, acoso, matrícula usurpada) sin dejar
  procesos sin respuesta.
- **Alternativas descartadas:** solo bloquear el login (deja postulaciones y vacantes en el limbo); no
  desactivar en el MVP.
- **Detalle (2026-10-20):** si la cuenta estaba dada de baja, la desactivación manda y el borrado del
  día 15 se cancela.
- **Pendiente:** cómo se responde a los postulantes de una empresa desactivada (P-EMP-03) y desde qué
  pantalla lo hace la escuela (P-ADM-01).
- **Reglas afectadas:** RN-CTA-10, RN-CTA-11, RN-ADM-05. Corrige HZ-32.

### DEC-012 · En el MVP la empresa no puede darse de baja sola
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-06
- **Decisión:** no hay botón de baja para empresas; si una empresa quiere irse, lo pide a la escuela y
  la escuela la desactiva (DEC-011). El botón se evalúa después del MVP.
- **Motivo:** un flujo menos que construir y probar; la escuela se entera de qué empresas se van.
- **Alternativas descartadas:** botón de baja con el mismo efecto que la desactivación.
- **Reglas afectadas:** RN-CTA-13.

### DEC-013 · Matrícula, estatus académico y eliminación de `INACTIVO`
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Pregunta:** P-CTA-08
- **Decisión:**
  - **Matrícula:** el estudiante no puede cambiarla (como hoy); solo la escuela la corrige desde su
    panel, para errores de captura y usurpaciones. El registro pide confirmarla antes de crear la
    cuenta.
  - **Estatus (Activo/Egresado) y cuatrimestre:** los actualiza el propio estudiante en
    Configuración.
  - **`INACTIVO`:** se elimina del estatus académico. Nadie llega a él y bloquearía postulaciones
    contra D-03; para sacar a alguien está la desactivación (DEC-011).
- **Motivo:** la matrícula es un dato institucional; el estatus cambia con el tiempo y solo el
  estudiante sabe cuándo se graduó.
- **Alternativas descartadas:** que el estudiante edite su matrícula; que nadie la corrija (hoy);
  que solo la escuela actualice el estatus; mantener `INACTIVO`.
- **Pendiente:** la pantalla de la escuela para corregir matrículas (P-ADM-01). Antes de quitar
  `INACTIVO` de la base, revisar que ninguna cuenta lo tenga.
- **Reglas afectadas:** RN-CTA-20, RN-CTA-21, RN-POS-01 (estatus). Corrige HZ-40 en cuanto al estatus.

### DEC-014 · El estado de la cuenta se guarda en una sola columna
- **Fecha:** 2026-10-20 · **Decidió:** PM · **Estado:** Vigente
- **Decisión:** la tabla `User` tendrá una columna `estadoCuenta` (enum) con `PENDIENTE`, `ACTIVA`,
  `BAJA_SOLICITADA` y `DESACTIVADA`, más las fechas y el motivo de cada cambio. Reemplaza deducir el
  estado de `verifiedAt`, `deletedAt` y `activo` combinados. Cada cuenta está en un solo estado.
- **Motivo:** evita combinaciones contradictorias (p. ej. dada de baja y desactivada a la vez), se
  lee igual que el spec y cada transición se prueba con su regla. La desactivación (DEC-011) y el
  corte de sesiones (DEC-007) ya obligan a tocar los mismos archivos (~25).
- **Alternativas descartadas:** seguir con campos sueltos y usar `activo` para la desactivación.
- **Riesgo y mitigación:** toca el login y requiere una migración con datos reales. Se hace en un
  solo ticket junto con HZ-32, se prueba primero en una base de pruebas, con tests por regla y
  recorriendo a mano los estados antes de pasar a `main`.
- **Reglas afectadas:** `01-cuentas.md` §2.2, RN-CTA-10, RN-CTA-11, RN-CTA-19.

## Acuerdos heredados por ratificar

Acuerdos registrados en `LINEA_BASE_UX.md` como "Confirmado por quien solicita la mejora". El PM debe
confirmarlos, modificarlos o retirarlos. Mientras tanto, las reglas que se basan en ellos están en
🟡 Por ratificar.

| Acuerdo | Resumen | Reglas | Pregunta para ratificar |
|---|---|---|---|
| D-01 | Catálogo público; sesión para postular; conservar la intención de postular durante registro y verificación | RN-VAC-03, RN-CTA-16 | Retorno ✅ ratificado (DEC-008) · catálogo público: P-VAC-06 |
| D-02 | Estudiantes y egresados usan el correo `@utchetumal.edu.mx` y matrícula | RN-CTA-01 | ✅ Ratificado (DEC-004) |
| D-03 | Cualquier estudiante verificado puede postular, sin bloqueo por estatus; aviso de trámites en estadías | RN-POS-01 | Sin bloqueo por estatus ✅ (DEC-013) · perfil mínimo: P-POS-03 · aviso: P-POS-10 |
| D-04 | Verificación de empresas con CSF privada y temporal; razón social, RFC, ubicación, contacto autorizado | RN-EMP-03, RN-EMP-12 | P-EMP-01, P-EMP-09 |
| D-05 | Matriz de estados de la empresa; edición solo en SIN_ENVIAR, PENDIENTE y REQUIERE_CAMBIOS | RN-EMP-04, RN-EMP-11 | P-EMP-02, P-ADM-02 |
| D-06 | Gracia de 5 min; mensajes de 1000 caracteres; ocultar terminadas a 30 días; snapshot de CV y perfil | RN-POS-04, RN-POS-05, RN-POS-14 | P-POS-02, P-POS-06, P-POS-08 |
| D-07 | Solo cifras verificables en portada; testimonios diferidos | — | ⚪ Fuera del núcleo |
| D-08 | Formulario de ayuda conectado a notificaciones de admin | — | ⚪ Fuera del núcleo |
| D-09 | Roles ADMIN y SUPERADMIN con matriz de permisos | RN-ADM-02 | P-ADM-04 |
| Fase 3 | PAUSADA y VENCIDA solo bloquean postulaciones nuevas; "cerrar recepción" y "concluir selección" separados; reservas confirmables tras concluir o suspender | RN-VAC-05, RN-VAC-06 | P-VAC-01, P-EMP-03, P-POS-01 |
