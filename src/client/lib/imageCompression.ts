export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  savedPercent: number;
}

/**
 * Client-side HTML5 Canvas image compression BEFORE uploading to Backblaze B2:
 * - Resizes longest side to max 1600px (maintaining aspect ratio)
 * - Encodes to WebP (fallback JPEG) at quality 0.78
 * - Keeps ~30 photos/clinic × 121 clinics × 2 years well under Backblaze B2's 10 GB Free Tier!
 */
export async function compressImageForUpload(
  inputFile: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<CompressedImageResult> {
  const maxDimension = options?.maxDimension ?? 1600;
  const quality = options?.quality ?? 0.78;

  const originalBytes = inputFile.size;

  const bitmap = await loadImage(inputFile);
  const { width, height } = fitDimensions(bitmap.width, bitmap.height, maxDimension);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดภาพด้วย Canvas');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);

  // Try WebP first; fallback to JPEG if browser lacks WebP encoder
  let mimeType = 'image/webp';
  let blob = await canvasToBlob(canvas, mimeType, quality);
  if (!blob || blob.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    blob = await canvasToBlob(canvas, mimeType, quality);
  }
  if (!blob) {
    throw new Error('ไม่สามารถบีบอัดรูปภาพได้');
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = inputFile.name.replace(/\.[^.]+$/, '') || 'clinic-photo';
  const compressedFile = new File([blob], `${baseName}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  const savedPercent =
    originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - compressedFile.size) / originalBytes) * 100))
      : 0;

  return {
    file: compressedFile,
    originalBytes,
    compressedBytes: compressedFile.size,
    width,
    height,
    savedPercent,
  };
}

function fitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDim: number
): { width: number; height: number } {
  if (srcWidth <= maxDim && srcHeight <= maxDim) {
    return { width: srcWidth, height: srcHeight };
  }
  const ratio = Math.min(maxDim / srcWidth, maxDim / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * ratio)),
    height: Math.max(1, Math.round(srcHeight * ratio)),
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('ไฟล์รูปภาพไม่ถูกต้องหรือไม่สามารถเปิดได้'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
