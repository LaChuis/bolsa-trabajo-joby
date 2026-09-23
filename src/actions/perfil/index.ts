// Barrel de las acciones de perfil del estudiante. Mantiene estable la ruta de
// import `@/actions/perfil` para todos los llamadores tras descomponer el God file.
// Los helpers internos (_shared) NO se re-exportan a propósito: no son endpoints.
export * from "./wizard";
export * from "./proyectos";
export * from "./experiencia";
export * from "./educacion";
export * from "./foto";
export * from "./cuenta";
export * from "./privacidad";
