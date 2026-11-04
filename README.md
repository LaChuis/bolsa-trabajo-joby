# 🎓 JobBy - Bolsa de Trabajo UT Chetumal

Plataforma de vinculación estudiantil y profesional para la Universidad Tecnológica de Chetumal. Construida con un stack moderno enfocado en rendimiento y escalabilidad.

## 🛠 Tecnologías Utilizadas
* **Framework:** Next.js 15 (App Router)
* **Lenguaje:** TypeScript / Node.js (v24+)
* **Base de Datos:** PostgreSQL
* **ORM:** Prisma 6
* **Estilos:** Tailwind CSS 4
* **Componentes UI:** shadcn/ui + lucide-react

---

## 🚀 Guía de Instalación Rápida para Desarrolladores

Para levantar el proyecto en tu máquina local, sigue estos pasos en orden:

### 1. Requisitos Previos
Asegúrate de tener instalado en tu computadora:
* [Node.js](https://nodejs.org/) (Versión 20 o superior. Recomendado v24+).
* [PostgreSQL](https://www.postgresql.org/) (Debe estar corriendo en tu máquina local o tener una URL en la nube).
* Git.

### 2. Clonar el repositorio e instalar dependencias
```bash
git clone <URL_DEL_REPOSITORIO>
cd bolsa-trabajo
npm install
```

*(Nota: Al ejecutar `npm install`, todas las librerías como shadcn, Prisma y Tailwind se instalarán automáticamente. No es necesario configurarlas de cero).*

### 3. Configurar Variables de Entorno
Crea un archivo llamado `.env` en la raíz del proyecto (al mismo nivel que el `package.json`).
Pega lo siguiente y reemplaza los valores con tus credenciales locales de PostgreSQL:

```env
# Ejemplo: postgresql://USUARIO:CONTRASEÑA@localhost:5432/NOMBRE_BD?schema=public
DATABASE_URL="postgresql://postgres:tu_password@localhost:5432/jobby_db?schema=public"
```

#### Interruptores de funciones extra (opcionales)
Apagan una función completa sin cambiar código (RN-GEN-01, RN-GEN-02 en `docs/spec/08-transversal.md`).
Todos vienen **encendidos**: si la variable no existe, está vacía o tiene otro valor, la función se
comporta como siempre. Solo la apagan `false`, `0`, `off`, `no` o `apagado` (sin distinguir mayúsculas).
En Vercel, el cambio se aplica en el siguiente despliegue.

| Variable | Apagada |
|---|---|
| `INTERRUPTOR_RELOJ` | Oculta "Reloj Inteligente" en Configuración; `/reloj` responde "no encontrado"; vincular y desvincular se niegan; `/api/smartwatch/code` y `/api/smartwatch/poll` responden 404 |
| `INTERRUPTOR_SUSCRIPCIONES` | El límite gratis/premium de la IA (hoy comentado en `/api/perfil/importar-ia`) no puede correr |
| `INTERRUPTOR_CV_IA` | Oculta "Importar datos desde mi CV con IA", "Importar datos desde CV" y "Asistente"; `/api/cv-upload`, `/api/cv-assistant`, `/api/cv-optimize` y `/api/perfil/importar-ia` responden 404. Subir un PDF y el Magic Resume siguen funcionando |

```env
# Ejemplo: congelar el reloj y las suscripciones (DEC-058)
INTERRUPTOR_RELOJ=false
INTERRUPTOR_SUSCRIPCIONES=false
```

Se leen en `src/lib/interruptores.ts`; para agregar otro interruptor basta una línea en
`VARIABLES_INTERRUPTOR`.

### 4. Configurar la Base de Datos (Prisma)
La estructura de la base se crea **solo con migraciones** (`prisma/migrations/`). No uses `npx prisma db push`:
cambia la base sin dejar migración y desalinea a todo el equipo.

```bash
# 1. Crea las tablas con las migraciones y genera el cliente de Prisma
npx prisma migrate dev

# 2. Llena la base con información de prueba (Usuarios, Empresas, Vacantes)
npx prisma db seed
```

*Si el seed fue exitoso, verás un mensaje verde en la consola.*

Si tu base local se creó antes con `db push` o no coincide con las migraciones, `migrate dev` te pedirá
reiniciarla. Para hacerlo directo (borra los datos de tu base local y vuelve a llenarla):

```bash
npx prisma migrate reset
```

### 5. Iniciar el Servidor de Desarrollo
```bash
npm run dev
```

---

## 📂 Estructura del Proyecto
* `/src/app` - Páginas y rutas principales de Next.js (`/login`, `/registro`).
* `/src/actions` - Server Actions (Lógica de backend, ej: `auth.ts`).
* `/src/components/ui` - Componentes reutilizables de shadcn (Botones, Inputs). ¡No los modifiques a menos que quieras cambiar el diseño global!
* `/src/lib` - Utilidades y configuración (ej. `prisma.ts`).
* `/prisma` - Esquema de la base de datos (`schema.prisma`) y script de datos iniciales (`seed.ts`).

---

## 💡 Notas Importantes para el Equipo
* **Cambiar la estructura de la base:** edita `prisma/schema.prisma` y corre
  `npx prisma migrate dev --name <cambio>` (por ejemplo, `--name telefono_estudiante`). Eso crea la
  migración en `prisma/migrations/`, la aplica en tu base y regenera el cliente. La migración se sube en
  el mismo MR que el cambio del esquema.
* **Después de un `git pull` con migraciones nuevas:** corre `npx prisma migrate dev` para aplicarlas en
  tu base local.
* **Producción:** las migraciones de producción las aplica el PM, a mano, con
  `npx prisma migrate deploy`; no se corren solas al desplegar. Nadie corre `migrate reset`, `migrate dev`
  ni `db push` contra producción.
* **Migración base (KAN-26):** las migraciones anteriores al 2026-11-03 se reemplazaron por una sola,
  `20261103000000_migracion_base`, que crea toda la base desde cero. Las anteriores quedan en el
  historial de git.












