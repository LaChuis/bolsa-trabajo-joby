import { NextResponse } from 'next/server';
import { estaEncendido, responderFuncionApagada } from '@/lib/interruptores';
import { estudianteParaIa } from '@/lib/ia/estudianteIa';
import { ErrorProveedorIa, limpiarRespuestaJson, llamarMiniMax, type MensajeIa } from '@/lib/ia/minimax';
import {
  consultarUsoIa, liberarUsoIa, mensajeLimiteIa, registrarTokensUsoIa, reservarUsoIa, textoUsoIa,
} from '@/lib/ia/usoIa';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// RN-GEN-02 (KAN-48): analizar un CV gasta uno de los análisis del mes. Cuenta cada análisis que llegó a la IA y tuvo
// respuesta (también «no es un CV»); no cuenta si MiniMax falla ni si el archivo no pasa las revisiones previas.
const ACCION = 'CV_PDF_PARSE' as const;
const IA_NO_DISPONIBLE = 'El servicio de IA no respondió. Inténtalo más tarde; este intento no cuenta.';

const cvSchema = {
  type: "object",
  properties: {
    resumen: { 
      type: "string", 
      description: "Resumen profesional o descripción del perfil (elevator pitch). Máximo 300 caracteres." 
    },
    habilidades: {
      type: "array",
      description: "Lista de conocimientos técnicos, herramientas o habilidades blandas.",
      items: { type: "string" }
    },
    idiomas: {
      type: "array",
      description: "Idiomas y niveles (ej. Inglés - B2, Español - Nativo).",
      items: { type: "string" }
    },
    experiencias: {
      type: "array",
      description: "Lista de empleos y experiencias laborales anteriores.",
      items: {
        type: "object",
        properties: {
          empresa: { type: "string", description: "Nombre de la empresa o institución" },
          puesto: { type: "string", description: "Cargo o rol desempeñado" },
          logros: { 
            type: "array", 
            description: "Lista de viñetas con tareas, responsabilidades y logros.", 
            items: { type: "string" } 
          },
          fechaInicio: { 
            type: "string", 
            description: "Fecha de inicio en formato YYYY-MM-DD. Si solo menciona el año, rellenar como YYYY-01-01." 
          },
          fechaFin: { 
            type: "string", 
            description: "Fecha de finalización en formato YYYY-MM-DD. Dejar vacío si es el empleo actual." 
          }
        },
        required: ["empresa", "puesto", "fechaInicio"]
      }
    },
    educacion: {
      type: "array",
      description: "Lista de títulos académicos, carreras, cursos relevantes, certificaciones o estudios adicionales del candidato.",
      items: {
        type: "object",
        properties: {
          titulo: { type: "string", description: "Nombre de la carrera, grado, curso o certificación (ej: TSU en Desarrollo de Software, Certificación Scrum Master)" },
          institucion: { type: "string", description: "Universidad, instituto, escuela o emisor del certificado (ej: UT Chetumal, Platzi)" },
          año: { type: "integer", description: "Año de obtención o finalización. Si no se menciona o no está claro, omitir o dejar vacío." }
        },
        required: ["titulo", "institucion"]
      }
    }
  },
  required: ["resumen", "habilidades", "idiomas", "experiencias", "educacion"]
};

function mensajesParaIa(instrucciones: string, esquema: unknown, documento: { texto: string } | { mimeType: string; base64: string }): MensajeIa[] {
  const sistema: MensajeIa = {
    role: 'system',
    content: `Eres un asistente de IA experto que responde únicamente con JSON válido.\n\nEsquema requerido:\n${JSON.stringify(esquema, null, 2)}`,
  };
  if ('texto' in documento) {
    return [sistema, { role: 'user', content: `${instrucciones}\n\nContenido del documento:\n${documento.texto}` }];
  }
  return [sistema, {
    role: 'user',
    content: [
      { type: 'text', text: instrucciones },
      { type: 'image_url', image_url: { url: `data:${documento.mimeType};base64,${documento.base64}` } },
    ],
  }];
}

/** Uso del mes para el importador: cuántos análisis quedan y cuándo se renuevan. */
export async function GET() {
  if (!estaEncendido('cvIa')) return responderFuncionApagada();
  const estudiante = await estudianteParaIa();
  if ('respuesta' in estudiante) return estudiante.respuesta;
  const uso = await consultarUsoIa(estudiante.usuarioId, ACCION);
  return NextResponse.json({ ...uso, mensaje: textoUsoIa(ACCION, uso) });
}

export async function POST(request: Request) {
  if (!estaEncendido('cvIa')) return responderFuncionApagada();

  let reservaId: number | null = null;
  try {
    // 1. Solo estudiantes con su cuenta activa (HZ-77)
    const estudiante = await estudianteParaIa();
    if ('respuesta' in estudiante) return estudiante.respuesta;

    // 2. Recibir el archivo del FormData
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo no encontrado en la petición' }, { status: 400 });
    }

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Tipo de archivo no permitido. Solo se aceptan PDFs e imágenes.' }, { status: 400 });
    }

    if (file.size > 3 * 1024 * 1024) {
      return NextResponse.json({ error: 'El archivo excede el tamaño máximo permitido de 3MB' }, { status: 400 });
    }

    // 3. Convertir el archivo a Buffer/Base64
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = file.type;

    // 4. Extraer el texto del PDF antes de gastar un uso
    let documentText = "";
    const isPdf = mimeType === 'application/pdf';

    if (isPdf) {
      try {
        // Polyfill para evitar errores de DOMMatrix en entornos Next.js Node
        if (typeof global !== 'undefined') {
          if (!(global as any).DOMMatrix) {
            (global as any).DOMMatrix = class DOMMatrix {};
          }
          if (!(global as any).ImageData) {
            (global as any).ImageData = class ImageData {};
          }
          if (!(global as any).Path2D) {
            (global as any).Path2D = class Path2D {};
          }
          if (!(global as any).pdfjsWorker) {
            // @ts-ignore
            (global as any).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
          }
        }
        // @ts-ignore
        const { PDFParse } = require('pdf-parse');
        const buffer = Buffer.from(arrayBuffer);
        const parser = new PDFParse({ data: buffer });
        const pdfData = await parser.getText();
        // pdf-parse agrega «-- 1 of 2 --» por página: sin quitarlo, un PDF escaneado no parecería vacío
        documentText = (pdfData.text || "").replace(/^\s*-- \d+ of \d+ --\s*$/gm, "");
        await parser.destroy();
      } catch (pdfErr) {
        console.error("Error al extraer texto del PDF:", pdfErr);
        return NextResponse.json({ error: 'No se pudo leer el archivo PDF. Asegúrate de que no esté protegido o dañado.' }, { status: 400 });
      }
      if (!documentText.trim()) {
        return NextResponse.json({
          error: 'PDF_SIN_TEXTO',
          message: 'No pudimos leer texto en tu PDF. Si es escaneado, súbelo como imagen.',
        }, { status: 400 });
      }
    }

    // 5. Reservar uno de los análisis del mes (RN-GEN-02)
    const reserva = await reservarUsoIa(estudiante.usuarioId, ACCION);
    if (!reserva.ok) {
      return NextResponse.json({
        error: 'LIMITE_IA', message: mensajeLimiteIa(ACCION, reserva.renuevaEl), renuevaEl: reserva.renuevaEl,
      }, { status: 429 });
    }
    reservaId = reserva.id;
    const documento = isPdf ? { texto: documentText } : { mimeType, base64: base64Data };
    const tokens = { tokensEntrada: 0, tokensSalida: 0 };
    const sumarTokens = (r: { tokensEntrada: number; tokensSalida: number }) => {
      tokens.tokensEntrada += r.tokensEntrada;
      tokens.tokensSalida += r.tokensSalida;
    };

    // 6. Validación inicial del documento para evitar procesar archivos que no son CV
    const validationSchema = {
      type: "object",
      properties: {
        esCV: {
          type: "boolean",
          description: "true si el documento es un Currículum Vitae, Resumen Profesional, Hoja de Vida o perfil laboral de una persona. false en caso contrario."
        }
      },
      required: ["esCV"]
    };

    const valPrompt = `Analiza el documento adjunto y determina si corresponde a un Currículum Vitae (CV), Resumen Profesional, Hoja de Vida o perfil de trayectoria laboral de una persona.
    Responde únicamente con el esquema JSON indicado, indicando true en esCV si es un currículum, o false si es cualquier otro tipo de documento (tarea escolar, factura, receta, libro, imagen no relacionada, etc.).`;

    const validacion = await llamarMiniMax({ mensajes: mensajesParaIa(valPrompt, validationSchema, documento), maxTokens: 100 });
    sumarTokens(validacion);
    let esCv: unknown = true;
    try {
      esCv = JSON.parse(limpiarRespuestaJson(validacion.texto))?.esCV;
    } catch {
      // Si la validación no se puede leer, se sigue con la extracción, como antes
      console.warn("[cv-ia] La validación de «es un CV» no devolvió JSON.");
    }
    if (esCv === false) {
      await registrarTokensUsoIa(reserva.id, tokens);
      return NextResponse.json({
        error: 'INVALID_DOCUMENT',
        message: 'El archivo subido no parece ser un currículum vitae válido. Por favor, sube un documento con tu trayectoria profesional.',
        usosRestantes: reserva.restantes,
      }, { status: 400 });
    }

    const prompt = `Eres un experto procesador de datos. Tu tarea es extraer la información del currículum adjunto y estructurarla EXACTAMENTE según el esquema JSON proporcionado.

REGLAS ESTRICTAS:
No inventes información. Si un dato no aparece explícitamente en el documento, debes devolver un string vacío ("") o un arreglo vacío ([]).
No agregues claves ni campos nuevos que no estén definidos en el esquema.
Ajusta las fechas al formato más limpio posible (Ej. 'Enero 2020 - Diciembre 2022' o '2020-2022').
Ignora cualquier diseño visual, céntrate puramente en extraer el texto y mapearlo al esquema.
IMPORTANTE: Se extremadamente breve y conciso en las descripciones para evitar exceder el límite de texto. Resume cualquier descripción muy larga a un máximo de 1 o 2 oraciones breves.`;

    // 7. Extraer los datos del CV
    const extraccion = await llamarMiniMax({ mensajes: mensajesParaIa(prompt, cvSchema, documento), maxTokens: 4096 });
    sumarTokens(extraccion);
    await registrarTokensUsoIa(reserva.id, tokens);

    let cvData;
    try {
      cvData = JSON.parse(limpiarRespuestaJson(extraccion.texto));
    } catch {
      // HZ-77: la respuesta trae datos del CV; no se escribe en el registro
      console.error("[cv-ia] La IA devolvió un JSON que no se pudo leer.");
      return NextResponse.json({
        error: 'PARSE_ERROR',
        message: 'La IA devolvió un texto incompleto o con formato incorrecto. Por favor, intenta subirlo nuevamente.',
        usosRestantes: reserva.restantes,
      }, { status: 422 });
    }

    // Devolvemos los datos para vista previa del frontend sin guardarlos en la BD
    return NextResponse.json({ success: true, data: cvData, usosRestantes: reserva.restantes });

  } catch (error: unknown) {
    if (error instanceof ErrorProveedorIa) {
      // MiniMax falló: el intento no cuenta
      if (reservaId !== null) await liberarUsoIa(reservaId).catch(() => {});
      console.error("[cv-ia] MiniMax no respondió:", error.message);
      return NextResponse.json({ error: 'IA_NO_DISPONIBLE', message: IA_NO_DISPONIBLE }, { status: 502 });
    }
    console.error("Error al procesar el CV con IA:", error instanceof Error ? error.message : error);
    return NextResponse.json({
      error: 'ERROR_PROCESSING',
      message: 'Ocurrió un error al analizar el documento con la IA. Asegúrate de que el formato sea legible.'
    }, { status: 500 });
  }
}
