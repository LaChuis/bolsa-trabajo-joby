export const getCroppedImg = async (
    imageSrc: string,
    pixelCrop: any,
    maxWidth: number = 1200,
    maxHeight: number = 800,
    quality: number = 0.82
): Promise<File> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) throw new Error('No 2d context');

    // Escalado proporcional para evitar imágenes gigantescas que saturen la BD o memoria
    let targetWidth = pixelCrop.width;
    let targetHeight = pixelCrop.height;

    if (targetWidth > maxWidth || targetHeight > maxHeight) {
        const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
        targetWidth = Math.round(targetWidth * ratio);
        targetHeight = Math.round(targetHeight * ratio);
    }

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    // Mejor calidad de interpolación al redimensionar
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        targetWidth,
        targetHeight
    );

    return new Promise((resolve, reject) => {
        canvas.toBlob((file) => {
            if (file) {
                resolve(new File([file], "imagen_optimizada.jpeg", { type: "image/jpeg" }));
            } else {
                reject(new Error('Error al generar blob'));
            }
        }, 'image/jpeg', quality);
    });
};

/**
 * Comprime y redimensiona cualquier imagen en el navegador antes de enviarla al servidor.
 * Convierte fotos de celulares de 8MB-15MB en archivos nítidos de ~200KB-400KB.
 */
export const comprimirImagenArchivo = async (
    file: File,
    maxWidth: number = 1600,
    maxHeight: number = 1200,
    quality: number = 0.82
): Promise<File> => {
    const dataUrl = URL.createObjectURL(file);
    try {
        const image = await createImage(dataUrl);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;

        let width = image.width;
        let height = image.height;

        if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, width, height);

        return new Promise((resolve) => {
            canvas.toBlob((blob) => {
                if (blob) {
                    resolve(new File([blob], file.name.replace(/\.[^/.]+$/, ".jpeg"), { type: "image/jpeg" }));
                } else {
                    resolve(file);
                }
            }, 'image/jpeg', quality);
        });
    } catch {
        return file;
    } finally {
        URL.revokeObjectURL(dataUrl);
    }
};

const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', (error) => reject(error));
        image.setAttribute('crossOrigin', 'anonymous');
        image.src = url;
    });