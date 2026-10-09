package com.joby.estudiantes;

import com.getcapacitor.BridgeActivity;

/**
 * MainActivity de la app nativa Joby Estudiantes.
 *
 * Mantenida como mínimo (BridgeActivity). La señal "estoy en la app nativa"
 * se inyecta desde JavaScript en `(mobile)/layout.tsx` que setea la cookie
 * `joby_native=1` en cada navegación. El middleware la lee.
 *
 * ¿Por qué no desde Java? Porque Android WebView no permite agregar headers
 * HTTP arbitrarios a requests iniciadas por el navegador (cargar URL,
 * seguir links). Sólo se puede inyectar headers en WebSocket y en
 * shouldInterceptRequest, pero interceptar todo tiene costo en performance.
 *
 * La cookie via JS funciona porque:
 *  - Es first-party (mismo dominio que la app carga)
 *  - El WebView la envía en cada request automáticamente
 *  - Sobrevive a navegaciones SPA (no se pierde)
 */
public class MainActivity extends BridgeActivity {}
