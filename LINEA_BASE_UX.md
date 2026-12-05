# Línea base de producto y UX — Joby

> **Propósito:** acordar el comportamiento esperado antes de modificar los flujos del producto.
> **Alcance:** línea base inicial más decisiones aprobadas e implementación incremental; actualizado el 25 de septiembre de 2026.
> **Estado:** línea base técnica inicial; las políticas marcadas como pendientes requieren confirmación de Vinculación/UT Chetumal.

## 1. Estado de esta línea base

- La revisión describe lo que el código implementa o presenta; **no certifica que esas reglas sean la política institucional vigente**.
- El árbol de trabajo ya tenía numerosos cambios locales sin confirmar antes de crear este documento. Por ello, esta captura no debe tomarse como comparación limpia contra `main` ni contra producción.
- `npm test` necesita `@rolldown/binding-win32-x64-msvc` y `NODE_OPTIONS=--experimental-require-module` en el Node 22.11 de este entorno. Se instaló el binding solo en `node_modules`, sin tocar `package.json` ni `package-lock.json`.
- D-04 ya está implementado, migrado a la base local y con Prisma Client regenerado. Para aplicar la migración nueva también se reconciliaron cuatro restricciones faltantes de `20260922_fase1_comunidad_moderacion`, después de confirmar que los objetos restantes existían y no había filas que violaran esas restricciones.
- No se encontró instrumentación de analítica de producto en la búsqueda estática realizada. Los valores actuales de conversión y éxito de tareas quedan **sin línea base cuantitativa** hasta instrumentar y medir.

## 2. Perfiles y tareas que Joby debe permitir

| Perfil | Tarea principal | Recorrido visible en el código | Resultado que debe entender la persona |
|---|---|---|---|
| Visitante | Conocer el servicio y descubrir oportunidades | Portada → búsqueda/registro; también existen páginas públicas de empresa y accesos cortos de vacantes | Si puede explorar vacantes sin cuenta y qué necesita para postularse |
| Estudiante | Crear cuenta, completar perfil, encontrar vacante y postularse | Registro → verificación por correo → dashboard/perfil → vacante → postulación → seguimiento | Si su cuenta quedó activa, qué información falta y cuál es el estado de cada postulación |
| Egresado | Crear cuenta y acceder a oportunidades permitidas | El registro ofrece estatus `EGRESADO`; los requisitos y su diferencia frente a estudiante activo no quedan definidos por ese campo | Requisitos aplicables y alternativas si no puede usar el correo institucional |
| Empresa | Crear cuenta, verificar perfil, publicar vacantes y revisar candidaturas | Registro → OTP → perfil empresarial → envío a revisión → aprobación → vacante → candidatos | Estado de revisión, correcciones requeridas y condiciones para publicar |
| Administración | Revisar empresas y moderar contenido | Login admin → dashboard → empresas/configuración; existe ruta de moderación | Qué elementos requieren atención, cuáles son sus permisos y qué efecto tuvo cada decisión |

## 3. Reglas observadas en el código

Estas son **reglas implementadas o mensajes encontrados**, no políticas institucionales ya aprobadas.

### Identidad, registro y acceso

- El sistema tiene roles `ESTUDIANTE`, `EMPRESA` y `ADMIN` en `prisma/schema.prisma`.
- El formulario de estudiante acepta `ACTIVO` o `EGRESADO`, exige correo `@utchetumal.edu.mx`, matrícula de 10 dígitos y carrera; para `ACTIVO` exige periodo académico: `src/app/registro/page.tsx`. **Acuerdo D-02:** mantener un solo correo institucional para ambos estatus; no agregar un correo personal secundario en esta etapa.
- El esquema de base de datos también permite `INACTIVO` como estatus académico, aunque el formulario de registro revisado no lo ofrece: `prisma/schema.prisma`.
- El registro activa un flujo OTP; el código de servidor configura expiración de 15 minutos: `src/actions/registro.ts` y `src/actions/registroEmpresa.ts`.
- Ambos formularios requieren aceptación de aviso/términos. El requisito de correo institucional para egresados quedó confirmado en D-02; el alcance exacto del consentimiento sigue pendiente de validación institucional.

### Empresas

- El modelo contempla los estados `SIN_ENVIAR`, `PENDIENTE`, `REQUIERE_CAMBIOS`, `APROBADA`, `RECHAZADA` y `SUSPENDIDA`: `prisma/schema.prisma`.
- La interfaz muestra dichos estados y condiciona la publicación a la aprobación: `src/components/SidebarEmpresa.tsx` y `src/app/empresa/(dashboard)/inicio/page.tsx`.
- En el registro inicial el RFC puede quedar vacío; en el paso 1 del perfil empresarial RFC y razón social son obligatorios. Estado y municipio también se solicitan; en el paso 2 el teléfono de contacto es opcional: `src/app/registro/page.tsx`, `src/app/empresa/perfil-empresa/editar/paso-1/FormPaso1Empresa.tsx` y `src/app/empresa/perfil-empresa/editar/paso-2/FormPaso2Empresa.tsx`.
- La FAQ empresarial afirma que se debe adjuntar una Constancia de Situación Fiscal (CSF) de no más de tres meses y que la revisión tarda 24–48 horas hábiles. El paso 1 revisado no permite adjuntarla y el modelo `Empresa` no contiene un campo de archivo CSF; por tanto, esas promesas no corresponden al flujo/campos inspeccionados y deben validarse antes de mantenerlas.

### Vacantes y postulaciones

- El modelo contempla contratos `ESTADIA`, `MEDIO_TIEMPO`, `TIEMPO_COMPLETO`; modalidades `PRESENCIAL`, `HIBRIDO`, `REMOTO`; y estados de vacante `ABIERTA`, `PAUSADA`, `VENCIDA`, `CERRADA`: `prisma/schema.prisma`.
- La API `src/app/api/vacantes/route.ts` devuelve vacantes abiertas y vigentes de empresas aprobadas, permite búsqueda textual, modalidad, contrato y paginación.
- El dashboard estudiantil tiene búsqueda autenticada en `src/app/(dashboard)/inicio/page.tsx` y `src/app/(dashboard)/inicio/FiltrosVacantes.tsx`. D-01 ya define el comportamiento esperado del catálogo público y retorno a postulación; falta implementarlo y verificarlo de punta a punta.
- Las postulaciones contemplan estados `ENVIADA`, `VISTA`, `EN_REVISION`, `ACEPTADA`, `RECHAZADA`, `CANCELADA`. El esquema incluye una ventana editable de cinco minutos en sus comentarios/campos; la regla operativa completa debe validarse contra las acciones antes de describirla como política.

### Confianza, ayuda y contenido

- La portada y «Acerca de» presentan cifras, testimonios y afirmaciones institucionales; su vigencia y fuente deben confirmarse antes de tratarlos como datos reales: `src/app/page.tsx`, `src/app/acerca-de/page.tsx`.
- El sitio alterna varias denominaciones de la plataforma e instituciones; la marca oficial debe acordarse antes de normalizar el copy.
- La FAQ actual limita al estudiante a cursar el último cuatrimestre y tener IMSS para comenzar la búsqueda. Esto contradice D-03 y debe actualizarse al implementar la regla aprobada: `src/components/PublicHelpCenter.tsx`.
- Las preguntas frecuentes empresariales describen requisitos que deben cotejarse con formularios y operación: `src/components/PublicHelpCenter.tsx`, `src/app/registro/page.tsx`.
- La navegación admin revisada no incluye moderación pese a existir `/admin/moderacion`: `src/components/SidebarAdmin.tsx`, `src/app/admin/(dashboard)/moderacion/page.tsx`. Confirmar si ese módulo debe estar disponible para todos los admins o solo para roles autorizados.

## 4. Decisiones que bloquean cambios de producto

Resolverlas en sesión con la persona responsable de Vinculación/UT Chetumal. La columna de propuesta es una recomendación para facilitar la decisión, **no una regla asumida**.

| ID | Decisión | Acuerdo / propuesta | Responsable de validarla | Afecta | Estado |
|---|---|---|---|---|---|
| D-01 | ¿Se pueden explorar vacantes sin cuenta? | **Acuerdo:** catálogo público; exigir sesión para postularse. Conservar vacante e intención de postularse durante acceso/registro, verificación y perfil. Tras verificar una cuenta nueva, dirigir al perfil para completarlo; después retomar la vacante y continuar la solicitud. | Confirmado por quien solicita la mejora (2026-09-25) | Portada, catálogo, API pública, registro, autenticación, verificación, perfil y postulación | Implementada |
| D-02 | ¿Qué requisitos aplican a egresados y cómo se valida su identidad? | **Acuerdo:** mantener el requisito actual de correo `@utchetumal.edu.mx` para estudiantes activos y egresados, además de la matrícula requerida. No agregar un segundo correo personal por ahora. No se permitirá completar el registro estudiantil con un correo de otro dominio. | Confirmado por quien solicita la mejora (2026-09-25) | Registro, verificación, elegibilidad y ayuda | Implementada |
| D-03 | ¿Qué perfiles y tipos de vacante puede usar cada persona? | **Acuerdo:** cualquier cuenta estudiantil verificada con correo institucional puede buscar y postularse, sin bloquear por estatus académico, último cuatrimestre o IMSS. En vacantes de estadía (TSU e Ingeniería/Licenciatura), mostrar antes de confirmar la postulación que debe completar los trámites antes de formalizar con la empresa e indicar Vinculación Académica, edificio de biblioteca. Joby no recopilará ni almacenará esos documentos. | Confirmado por quien solicita la mejora (2026-09-25) | Búsqueda, postulación, ayuda y aviso específico de estadías | Implementada |
| D-04 | ¿Qué documentos y datos son obligatorios para verificar una empresa? | **Acuerdo aprobado:** razón social y RFC cotejados con CSF reciente (máximo 3 meses); nombre comercial; estado/municipio; persona de contacto con nombre/cargo/correo de cuenta verificado y declaración de autorización. Teléfono opcional. CSF privada solo durante revisión: el archivo se elimina al registrar resultado y se conserva dictamen/fecha/admin. No pedir identificación personal, CURP, datos bancarios ni acta/poder por defecto. | Confirmado por quien solicita la mejora (2026-09-25) | Registro, wizard empresarial, expediente admin, almacenamiento y FAQ | Implementada; migrada en base local |
| D-05 | ¿Qué significa cada estado de empresa y quién puede cambiarlo? | **Acuerdo aprobado:** matriz de transiciones y permisos; editar perfil permitido en `SIN_ENVIAR`, `REQUIERE_CAMBIOS` y `PENDIENTE`; aprobada y con cambios requiere volver a revisar; reactivar empresa rechazada o suspendida solo la realiza un administrador con motivo. | Confirmado por quien solicita la mejora (2026-09-25) | Autorización, navegación, notificaciones y copy | Implementada |
| D-06 | ¿Cuáles son las reglas oficiales de candidatura? | **Acuerdo:** ventana de gracia de 5 minutos para editar/cancelar; mensajes de empresa y notas limitadas a 1000 caracteres; postulaciones `CANCELADA` y `RECHAZADA` permanecen visibles 30 días y después se ocultan automáticamente; snapshot del CV y del perfil del estudiante persiste en la postulación. | Confirmado por quien solicita la mejora (2026-09-25) | Postulación, seguimiento y gestión de candidatos | Implementada |
| D-07 | ¿Qué cifras, testimonios y garantías pueden publicarse? | **Acuerdo:** mostrar solo datos verificables con fuente y fecha; los contadores de portada y "Acerca de" se calculan en vivo desde la base; testimonios se difieren hasta contar con casos firmados y autorizados por las personas citadas. | Confirmado por quien solicita la mejora (2026-09-25) | Portada, «Acerca de», perfiles públicos y marca | Implementada |
| D-08 | ¿Qué canal de ayuda existe y cuál es su compromiso de respuesta? | **Acuerdo:** formulario real conectado a `Notificacion` que llega al panel de cada administrador; confirmación neutra al usuario sin prometer plazos automáticos. Se difieren descargas de documentos hasta tener archivos reales. | Confirmado por quien solicita la mejora (2026-09-25) | Centro de ayuda, correo y estados de soporte | Implementada |
| D-09 | ¿Qué funciones y permisos tiene cada rol administrativo? | **Acuerdo:** matriz `puedeAcceder()` con dos roles (ADMIN, SUPERADMIN); las acciones de configuración y administración de admins quedan reservadas al SUPERADMIN. | Confirmado por quien solicita la mejora (2026-09-25) | Sidebar, layouts, rutas y Server Actions | Implementada |

## 5. Recorridos que usaremos como referencia

Los siguientes son recorridos objetivo para la próxima etapa. Los pasos sujetos a D-01…D-09 se implementarán solo después de acordar su regla.

### Estudiante / egresado

1. Entiende si Joby y la oportunidad aplican a su perfil.
2. Explora y filtra vacantes sin iniciar sesión.
3. Abre el detalle y conoce requisitos, ubicación, modalidad, fecha y empresa.
4. Selecciona postularse; si no tiene sesión, elige iniciar sesión o crear cuenta.
5. El sistema conserva la vacante y la intención de postularse mediante el flujo de acceso. El retorno solo acepta destinos internos válidos.
6. Si crea una cuenta, verifica su correo institucional y después llega a su perfil.
7. Completa los datos de perfil requeridos para postularse; se debe explicar cuáles faltan y por qué.
8. Si es una vacante de estadía TSU o Ingeniería/Licenciatura, lee el aviso sobre trámites y Vinculación Académica; Joby no le pide subir esos documentos.
9. Al completar el perfil y confirmar el aviso aplicable, vuelve a la vacante seleccionada y continúa la postulación sin repetir la búsqueda.
10. Envía la solicitud y recibe confirmación inequívoca; después puede consultar su estado.

### Flujo confirmado D-01: vacante pública → autenticación → postulación

`Explorar vacante pública → seleccionar «Postularme» → (si no hay sesión) iniciar sesión o crear cuenta → (cuenta nueva) verificar correo → completar perfil si hace falta → volver a la vacante original → completar/enviar postulación.`

- Para una persona que inicia sesión con cuenta existente, el retorno también conserva la vacante. Si el perfil no cumple los requisitos de postulación, primero completa el perfil.
- La intención de postularse debe persistir a través de login, registro y verificación; al volver, la persona debe ver la vacante y el paso pendiente, no una postulación enviada automáticamente sin su confirmación.
- El mecanismo de retorno debe validar rutas internas y no aceptar URLs externas arbitrarias.
- **Pendiente de D-06:** acordar exactamente qué campos/perfil son obligatorios para enviar una solicitud.

### Acuerdo D-02: correo de estudiantes y egresados

- Mantener el correo institucional `@utchetumal.edu.mx` como requisito para registrar/verificar una cuenta estudiantil, tanto `ACTIVO` como `EGRESADO`.
- Mantener la matrícula obligatoria según el formulario actual; no añadir un correo personal secundario por ahora.
- El código revisado valida el dominio y el formato de matrícula, y evita matrículas duplicadas. No se encontró evidencia de una consulta a un padrón institucional que verifique que la matrícula corresponde al correo; ese mecanismo no se debe prometer hasta confirmarlo.

### Acuerdo D-03: elegibilidad y vacantes de estadía

- Cualquier cuenta estudiantil verificada por correo institucional puede buscar y postularse a las vacantes. Joby no bloqueará por estatus académico, último cuatrimestre ni IMSS.
- Para una vacante de estadía profesional, tanto TSU como Ingeniería/Licenciatura, mostrar un aviso antes de confirmar la postulación: antes de formalizar con la empresa, el estudiante deberá completar los documentos/trámites requeridos para su estadía.
- El aviso indicará que puede obtener más información con Vinculación Académica en el edificio de biblioteca. No se solicitarán, cargarán ni almacenarán en Joby esos documentos.
- La postulación en Joby no equivale a completar los trámites de estadía ni a formalizar el vínculo con la empresa.
- La FAQ que actualmente menciona último cuatrimestre e IMSS debe alinearse con esta decisión al implementar el flujo.

### Implementación D-04: verificación empresarial

#### Información acordada e implementada

**Necesaria para identificar a la empresa y contactar a una persona responsable:**

- Nombre comercial.
- Razón social y RFC, capturados y coincidentes con la documentación fiscal.
- Estado y municipio donde opera la empresa. Pedir calle/número solo si Vinculación lo necesita para comprobar el establecimiento; no publicar automáticamente un domicilio fiscal. Si la vacante se realiza en otra ubicación, pedirla en el formulario de vacante.
- Nombre, cargo y correo verificado de una persona de contacto que declare estar autorizada para administrar las vacantes de la empresa. Solicitar teléfono solo si Vinculación confirma que lo necesita para la revisión o contacto.
- Constancia de Situación Fiscal en PDF, emitida durante los últimos 3 meses, para cotejar RFC y razón social.

**Información pública del perfil, no documentos de verificación:** descripción de la empresa, sitio web, redes, logo, banner y fotografías. El teléfono de contacto es opcional y no bloquea el envío del expediente.

#### Validación sugerida

1. Verificar el correo de la cuenta por OTP.
2. Exigir que el contacto declare que está autorizado para administrar el perfil y gestionar vacantes.
3. Comparar razón social y RFC capturados con la CSF, validar manualmente que fue emitida durante los últimos 3 meses y comprobar que el RFC no esté asociado a otra empresa en Joby.
4. Registrar quién revisó, cuándo y el resultado. El archivo se sirve mediante una ruta exclusiva de administración y se elimina al registrar el resultado; nunca se entrega desde un perfil público.

#### Datos que no conviene pedir por defecto

- Identificación oficial, CURP o datos personales sensibles del reclutador.
- CLABE/cuenta bancaria, declaraciones fiscales, listas de empleados o información financiera.
- Acta constitutiva, poderes notariales u otros expedientes corporativos extensos, salvo que una regla institucional/legal confirme que son necesarios para un convenio o facultad de firma.

El flujo guarda temporalmente el PDF en una tabla separada, restringe su descarga a administración y borra el contenido al registrar la revisión. Conserva resultado, fecha y admin revisor. Antes de desplegarlo fuera de desarrollo, confirmar que el aviso de privacidad institucional describe este tratamiento.

### Acuerdo D-05: estados, transiciones y permisos de la empresa

#### Matriz de transiciones

| Origen | Destino | Actor | Validación previa |
|---|---|---|---|
| `SIN_ENVIAR` | `PENDIENTE` | Empresa | Perfil completo (RFC, razón social, ubicación, contacto autorizado y CSF pendiente de revisión) |
| `PENDIENTE` | `REQUIERE_CAMBIOS` | Administración | Motivo obligatorio y comunicación a la empresa |
| `PENDIENTE` | `APROBADA` | Administración | CSF validada + perfil legal completo + contacto autorizado |
| `PENDIENTE` | `RECHAZADA` | Administración | Motivo obligatorio |
| `APROBADA` | `REQUIERE_CAMBIOS` | Administración | Motorio obligatorio y borrado de CSF pendiente para forzar nueva subida |
| `APROBADA` | `SUSPENDIDA` | Administración | Motivo obligatorio; se pausan vacantes |
| `RECHAZADA` | `PENDIENTE` | Administración | Solo admin con motivo; actualiza historial |
| `SUSPENDIDA` | `PENDIENTE` | Administración | Solo admin con motivo; actualiza historial |
| `REQUIERE_CAMBIOS` | `PENDIENTE` | Empresa | CSF pendiente de revisión + perfil legal completo + contacto autorizado |

#### Edición del perfil por estado

- **Editable:** `SIN_ENVIAR`, `REQUIERE_CAMBIOS`, `PENDIENTE`.
- **Bloqueada:** `APROBADA`, `RECHAZADA`, `SUSPENDIDA`.
- Cuando la empresa está `APROBADA` y quiere modificar RFC, razón social o contacto autorizado, debe pasar a `REQUIERE_CAMBIOS` para que la administración vuelva a cotejar la CSF.

#### Acciones de empresa y administración

- **Empresa (panel):** enviar a revisión (`SIN_ENVIAR`/`REQUIERE_CAMBIOS → PENDIENTE`), ver motivo cuando está en `REQUIERE_CAMBIOS`, esperar notificación.
- **Administración (expediente):** aprobar, rechazar, solicitar correcciones, suspender, reactivar y registrar dictamen de CSF. Todas las acciones requieren motivo visible para la empresa, excepto aprobar.
- **Reactivación (RECHAZADA/SUSPENDIDA → PENDIENTE):** la ejecuta un administrador; se actualiza el historial. La empresa no se reactiva a sí misma.

#### Limpieza de la CSF en cambios sensibles

- Cualquier cambio de RFC, razón social, o pasar de `APROBADA` a `REQUIERE_CAMBIOS`, invalida la CSF pendiente y la deja en `PENDIENTE` sin archivo, forzando una nueva subida.

### Acuerdo Fase 3: recepción, selección y reservas

Confirmado por quien solicita la mejora el 2026-10-05:

- `PAUSADA` y `VENCIDA` bloquean solo nuevas postulaciones. Una empresa aprobada puede evaluar candidaturas existentes mientras la selección no haya concluido formalmente.
- **Cerrar recepción** impide nuevas postulaciones y conserva la evaluación de las existentes.
- **Concluir selección** es una acción separada para la empresa aprobada. Registra `procesoConcluidoAt` y `causaConclusion = CANCELADA_EMPRESA`; resuelve por lotes las candidaturas no seleccionadas como `RECHAZADA`, con un motivo de cierre empresarial distinto de cupo cubierto. Respeta la gracia original.
- Las reservas ya emitidas siguen confirmables hasta su `expiraAt` original tras la conclusión empresarial o suspensión. No se amplía el plazo ni se representa una revocación mediante `DECLINADA` o `VENCIDA`.
- La conclusión empresarial y la suspensión conservan las plazas confirmadas y el historial. La expiración automática solo cambia reservas cuyo plazo realmente terminó; este acuerdo no modifica la política global de eliminación de cuentas.
- Suspender no altera estados de recepción cerrada/vencida ni marcas de conclusión. Reactivar una empresa no reabre vacantes automáticamente.

### Empresa

1. Entiende requisitos, documentos y duración aproximada del proceso.
2. Crea cuenta y verifica el correo.
3. Completa datos legales y de contacto sin confundirlos con información promocional.
4. Envía el expediente y recibe confirmación.
5. Sigue el estado y corrige campos concretos si se le solicita.
6. Tras la aprobación, crea/publica una vacante y gestiona candidaturas.

### Administración

1. Encuentra pendientes de revisión o moderación.
2. Consulta datos y documentos necesarios en un expediente coherente.
3. Decide usando acciones y permisos claros.
4. Deja motivo, registro y comunicación comprensible para la persona afectada.
5. Comprueba que la decisión cambió el estado y habilitó/bloqueó lo esperado.

## 6. Métricas y línea base

No hay valores actuales confirmados de conversión. No inventar cifras de partida. Primero hay que definir eventos, obtener aprobación de privacidad y medir una ventana inicial comparable.

| Métrica | Definición | Estado actual |
|---|---|---|
| Búsquedas con resultados | Búsquedas que devuelven al menos una vacante ÷ búsquedas ejecutadas | Sin medición detectada |
| Apertura de vacante | Sesiones con detalle abierto ÷ sesiones que vieron resultados | Sin medición detectada |
| Conversión a postulación | Postulaciones creadas ÷ inicios de postulación | Sin medición detectada |
| Finalización de registro | Cuentas verificadas ÷ registros iniciados, segmentado por rol | Sin medición detectada |
| Finalización de perfil | Perfiles que alcanzan el requisito acordado ÷ perfiles iniciados | Existe indicador de producto, pero no una serie de analítica confirmada |
| Tiempo de revisión empresarial | Mediana entre envío a revisión y decisión | Sin medición detectada |
| Éxito de tarea | Participantes que completan la tarea sin ayuda ÷ participantes que la intentan | Pendiente de pruebas con usuarios |
| Contactos de soporte | Consultas por motivo y punto del flujo | No se confirmó un canal/registro funcional en esta revisión |

### Método de primera medición

1. Acordar con privacidad qué eventos se pueden medir y qué datos no deben recopilarse.
2. No registrar contraseñas, OTP, datos de documentos, texto privado de mensajes ni contenido de CV como analítica.
3. Medir el embudo de D-01 con eventos mínimos: detalle público visto, intento de postular, login/registro iniciado, verificación completada, perfil completado y postulación enviada. Usar identificadores técnicos mínimos y no incluir PII en URLs/eventos.
4. Hacer una prueba formativa moderada de tareas con 3–5 personas por perfil disponible. Es una muestra para encontrar fricciones, no una estimación estadística de toda la comunidad.
5. Registrar por tarea: éxito/error, paso de abandono, necesidad de ayuda y comentario textual anonimizado.
6. Medir los eventos de producto durante una ventana acordada después de tener el recorrido implementado.
7. Comparar antes/después con la misma definición de evento y periodo; segmentar por rol sin exponer datos personales.

## 7. Calidad técnica de partida

- `package.json` ofrece `npm test`, `npm run lint` y `npm run build`; existe Vitest + Testing Library.
- `npx prisma validate`, `npx prisma migrate status`, `npx tsc --noEmit` y `npm run build` pasaron; la base local informa que el esquema está actualizado.
- El lint dirigido a los archivos de D-04 terminó sin errores; reportó tres advertencias preexistentes (dos `<img>` y la compatibilidad de `react-hook-form` con React Compiler).
- La prueba nueva `src/lib/perfilEmpresa.test.ts` pasó (4/4). La suite completa ejecutó 132 pruebas: 131 pasaron y queda un fallo en `src/lib/vacanteForm.test.ts` (`acepta una vacante válida`).
- `npm run lint` global reportó 347 errores y 260 advertencias preexistentes en el árbol de trabajo; el lint dirigido a este cambio no tuvo errores.
- La guía `.claude/docs/rules/tests.md` indica que Playwright y una barrera de CI aún no están configurados. La cobertura de flujos críticos debe comprobarse cuando el entorno de pruebas vuelva a funcionar.
- Antes de refactorizar una ruta, registrar su comportamiento actual con una prueba de caracterización cuando sea posible; no usar una refactorización amplia para resolver dudas de política de producto.

## 8. Criterios para cerrar el punto 1

- [ ] D-01 a D-09 tienen respuesta, responsable y fecha; lo no aplicable queda marcado como tal.
- [x] D-01: vacantes públicas; login/registro necesario para postular; conservar intención y vacante; verificar correo y completar perfil antes de retomar la postulación.
- [x] D-02: estudiantes activos y egresados usan un solo correo `@utchetumal.edu.mx` y mantienen el requisito de matrícula; sin segundo correo por ahora.
- [x] D-03: cualquier cuenta estudiantil con correo institucional verificado puede buscar/postularse; sin bloqueo por estatus académico, último cuatrimestre o IMSS; avisar trámites para estadías TSU e Ingeniería/Licenciatura sin recopilar documentos y orientar a Vinculación Académica en biblioteca.
- [x] D-04: CSF privada temporal, cotejo manual de RFC/razón social y vigencia, autorización del contacto, teléfono opcional, y registro de resultado/fecha/revisor.
- [ ] Requisitos de estudiante activo y egresado coinciden con registro, ayuda y operación institucional.
- [ ] Documentación de empresa, estados, responsables y transiciones quedan aprobados.
- [x] Se define acceso público/autenticado para buscar, abrir y postularse (D-01).
- [ ] Cifras, testimonios, marca y garantías públicas tienen fuente verificable o quedan retiradas de la línea base.
- [ ] Se aprueba el diccionario de eventos/privacidad y las definiciones de métricas.
- [ ] Dejar el entorno de Vitest reproducible con la versión de Node requerida y resolver el fallo existente de `src/lib/vacanteForm.test.ts`.
- [x] Aplicar `20260925000000_verificacion_empresa_csf` a la base de desarrollo y regenerar el cliente Prisma.

**Siguiente punto habilitado:** corregir búsquedas y acciones con resultados visibles, usando las decisiones aprobadas y conservando el estado anterior para comparación.
