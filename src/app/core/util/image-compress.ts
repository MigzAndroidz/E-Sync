export const MAX_AVATAR_INPUT_BYTES = 10 * 1024 * 1024;
/** Avatars are stored inline (data URL) on Spark; firestore.rules caps the string at 90,000 chars. */
export const MAX_INLINE_AVATAR_BYTES = 60 * 1024;

/**
 * Decodes an image File and re-encodes it as a JPEG Blob no larger than
 * `maxDimension` x `maxDimension` so avatars stay small (uploaded to storage, not inlined).
 */
export function compressImageFile(
  file: File,
  maxDimension = 256,
  quality = 0.82
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }
    if (file.size > MAX_AVATAR_INPUT_BYTES) {
      reject(new Error('Image is too large (max 10 MB).'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image.'));
    };
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Image processing is not supported on this device.'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Failed to compress the image.'))),
        'image/jpeg',
        quality
      );
    };
    img.src = objectUrl;
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

/** Attempts (dimension, quality) from best to smallest until the JPEG fits `maxBytes`. */
export const AVATAR_ATTEMPTS: ReadonlyArray<readonly [number, number]> = [
  [256, 0.82],
  [256, 0.7],
  [224, 0.6],
  [192, 0.55],
  [160, 0.5],
  [128, 0.45]
];

/** Compresses an avatar to ≤ 256 px and ≤ `maxBytes` (default 60 KB). */
export async function compressAvatar(
  file: File,
  maxBytes = MAX_INLINE_AVATAR_BYTES,
  compress: (file: File, dim: number, q: number) => Promise<Blob> = compressImageFile
): Promise<Blob> {
  for (const [dim, q] of AVATAR_ATTEMPTS) {
    const blob = await compress(file, dim, q);
    if (blob.size <= maxBytes) return blob;
  }
  throw new Error('Could not shrink this photo enough. Please choose a simpler image.');
}
