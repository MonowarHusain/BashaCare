"use client";

export type ImageCompressionProfile = "issue" | "receipt";

export interface CompressionProfileConfig {
  maxDimension: number;
  targetBytes: number;
  hardCapBytes: number;
  startQuality: number;
  minQuality: number;
}

export const COMPRESSION_PROFILES: Record<
  ImageCompressionProfile,
  CompressionProfileConfig
> = {
  issue: {
    maxDimension: 960,
    targetBytes: 65 * 1024,
    hardCapBytes: 85 * 1024,
    startQuality: 0.68,
    minQuality: 0.38,
  },
  receipt: {
    maxDimension: 1150,
    targetBytes: 115 * 1024,
    hardCapBytes: 145 * 1024,
    startQuality: 0.76,
    minQuality: 0.48,
  },
};

export interface CompressedWebPResult {
  blob: Blob;
  sizeBytes: number;
  sizeKb: number;
  width: number;
  height: number;
  mimeType: string;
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

function loadImageElement(file: File): Promise<{
  source: HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const timer = setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image decode timed out."));
    }, 10_000);
    img.onload = () => {
      clearTimeout(timer);
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode the selected image file."));
    };
    img.src = objectUrl;
  });
}

async function encodeCanvasWithCap(
  canvas: HTMLCanvasElement,
  mimeType: "image/webp" | "image/jpeg",
  config: CompressionProfileConfig
): Promise<Blob | null> {
  const step = 0.08;
  let bestBlob: Blob | null = null;
  let q = config.startQuality;

  while (q >= config.minQuality - 0.001) {
    const clampedQ = Math.max(config.minQuality, Number(q.toFixed(2)));
    const candidate = await canvasToBlob(canvas, mimeType, clampedQ);
    if (!candidate) break;
    if (mimeType === "image/webp" && candidate.type !== "image/webp") {
      return null;
    }
    bestBlob = candidate;
    if (candidate.size <= config.targetBytes) {
      return candidate;
    }
    if (clampedQ <= config.minQuality) break;
    q -= step;
  }

  return bestBlob;
}

/**
 * Compresses an image file iteratively in the browser to lightweight WebP
 * using two governed profiles:
 * - "issue" (Issue Before & Proof After): 960px max, ~65 KB target, 85 KB hard cap
 * - "receipt" (Vendor Receipts): 1150px max, ~115 KB target, 145 KB hard cap
 */
export async function compressImageToWebP(
  file: File,
  profile: ImageCompressionProfile = "issue"
): Promise<CompressedWebPResult> {
  const config = COMPRESSION_PROFILES[profile];
  let bitmap: ImageBitmap | null = null;
  let imgCleanup: (() => void) | null = null;
  let drawSource: CanvasImageSource;
  let srcWidth = 0;
  let srcHeight = 0;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file);
        drawSource = bitmap;
        srcWidth = bitmap.width;
        srcHeight = bitmap.height;
      } catch {
        const loaded = await loadImageElement(file);
        drawSource = loaded.source;
        srcWidth = loaded.width;
        srcHeight = loaded.height;
        imgCleanup = loaded.cleanup;
      }
    } else {
      const loaded = await loadImageElement(file);
      drawSource = loaded.source;
      srcWidth = loaded.width;
      srcHeight = loaded.height;
      imgCleanup = loaded.cleanup;
    }

    if (srcWidth <= 0 || srcHeight <= 0) {
      throw new Error("Image has zero dimensions.");
    }

    const scale = Math.min(1, config.maxDimension / Math.max(srcWidth, srcHeight));
    let targetWidth = Math.max(1, Math.round(srcWidth * scale));
    let targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    const drawToCanvas = (w: number, h: number) => {
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas 2D context is unavailable.");
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(drawSource, 0, 0, w, h);
    };

    drawToCanvas(targetWidth, targetHeight);

    let mimeUsed: "image/webp" | "image/jpeg" = "image/webp";
    let finalBlob = await encodeCanvasWithCap(canvas, "image/webp", config);
    if (!finalBlob) {
      mimeUsed = "image/jpeg";
      finalBlob = await encodeCanvasWithCap(canvas, "image/jpeg", config);
    }

    // If still above hardCapBytes after minQuality, gently downscale once more
    if (finalBlob && finalBlob.size > config.hardCapBytes) {
      targetWidth = Math.max(320, Math.round(targetWidth * 0.82));
      targetHeight = Math.max(320, Math.round(targetHeight * 0.82));
      drawToCanvas(targetWidth, targetHeight);
      const smallerBlob = await canvasToBlob(
        canvas,
        mimeUsed,
        config.minQuality
      );
      if (smallerBlob && smallerBlob.size < finalBlob.size) {
        finalBlob = smallerBlob;
      }
    }

    if (!finalBlob) {
      throw new Error("Failed to encode compressed photo.");
    }

    return {
      blob: finalBlob,
      sizeBytes: finalBlob.size,
      sizeKb: Math.max(1, Math.round(finalBlob.size / 1024)),
      width: targetWidth,
      height: targetHeight,
      mimeType: finalBlob.type || mimeUsed,
    };
  } catch (err) {
    console.error("[WebPhotoUpload]", "compress_fallback_original", err);
    return {
      blob: file,
      sizeBytes: file.size,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      width: 0,
      height: 0,
      mimeType: file.type || "image/jpeg",
    };
  } finally {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // Ignore cleanup error
      }
    }
    if (imgCleanup) {
      imgCleanup();
    }
  }
}

function appendImageKitTransform(url: string, transform: string): string {
  const clean = (url || "").trim();
  if (!clean || !clean.includes("ik.imagekit.io")) {
    return clean;
  }
  try {
    const parsed = new URL(clean);
    parsed.searchParams.set("tr", transform);
    return parsed.toString();
  } catch {
    const sep = clean.includes("?") ? "&" : "?";
    return `${clean}${sep}tr=${transform}`;
  }
}

/**
 * Returns an optimized ImageKit thumbnail URL (320px WebP, q=55) for drawer cards.
 */
export function getImageKitThumbUrl(url: string): string {
  return appendImageKitTransform(url, "w-320,q-55,f-webp");
}

/**
 * Returns an optimized ImageKit zoom/lightbox URL (1080px WebP, q=72).
 */
export function getImageKitZoomUrl(url: string): string {
  return appendImageKitTransform(url, "w-1080,q-72,f-webp");
}
