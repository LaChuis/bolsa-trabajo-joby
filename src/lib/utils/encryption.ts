import crypto from 'crypto';
import { getSecreto } from '@/lib/env';

const ALGORITHM = 'aes-256-cbc';

// ENCRYPTION_KEY es obligatoria, de exactamente 32 caracteres, y no tiene valor de respaldo (RN-CTA-15).
function getClaveCifrado(): Buffer {
  return Buffer.from(getSecreto('ENCRYPTION_KEY'));
}

export function encryptId(id: number): string {
  // Generamos un Vector de Inicialización (IV) aleatorio de 16 bytes para cada encriptación
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getClaveCifrado(), iv);
  
  let encrypted = cipher.update(id.toString(), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  // Retornamos el IV y el texto cifrado concatenados por dos puntos
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decryptId(encryptedText: string): number | null {
  // Fuera del try: si falta la clave debe fallar, no pasar por enlace inválido.
  const clave = getClaveCifrado();
  try {
    const [ivHex, encryptedHex] = encryptedText.split(':');
    if (!ivHex || !encryptedHex) return null;

    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, clave, iv);
    
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    const parsedId = parseInt(decrypted, 10);
    return isNaN(parsedId) ? null : parsedId;
  } catch {
    // Si la cadena fue manipulada o el IV es inválido, retornará null
    return null;
  }
}
