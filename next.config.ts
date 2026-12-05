import type { NextConfig } from "next";
import { verificarSecretosObligatorios } from "./src/lib/env";

// RN-CTA-15: sin sus claves secretas Joby no compila ni arranca. Next carga este archivo en
// `next dev`, `next build` y `next start`, después de leer los .env. Es la única revisión que detiene
// `next build`: ahí Next no llama a register() de src/instrumentation.ts.
verificarSecretosObligatorios();

const nextConfig: NextConfig = {
  // Permite empaquetar un servidor autónomo ligero (`server.js`) para Azure App Service
  // cuando STANDALONE_BUILD=true en el pipeline CI/CD, sin alterar el despliegue en Vercel.
  output: process.env.STANDALONE_BUILD === "true" ? "standalone" : undefined,
  reactCompiler: true,
  experimental: {
    serverActions: {
      // HZ-113: Vercel corta en 4.5 MB por petición; los archivos llegan hasta 4 MB (`src/lib/limitesSubida.ts`)
      bodySizeLimit: "4.5mb",
    },
  },
};

export default nextConfig;
