"use client";

import { auth } from "@/lib/firebase";

const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";

interface UploadSignResponse {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
  folder: string;
  error?: string;
}

interface ImageKitUploadResponse {
  url?: string;
  message?: string;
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
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode the selected image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses and downscales an image file in the browser into lightweight WebP
 * (with automatic JPEG fallback on browsers lacking WebP canvas export).
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 1280,
  quality = 0.78
): Promise<Blob> {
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

    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
    if (webpBlob && webpBlob.type === "image/webp") {
      return webpBlob;
    }

    const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
    if (jpegBlob) {
      return jpegBlob;
    }

    throw new Error("Failed to encode compressed photo.");
  } finally {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // Ignore cleanup failure
      }
    }
    if (imgCleanup) {
      imgCleanup();
    }
  }
}

/**
 * Compresses an issue or receipt photo client-side, requests a short-lived HMAC signature
 * from `/api/upload-sign`, and uploads directly to ImageKit.io.
 */
export async function uploadTicketPhoto(params: {
  buildingId: string;
  ticketId: string;
  file: File;
  kind: "issue" | "receipt";
}): Promise<{ url: string; sizeKb: number }> {
  const { buildingId, ticketId, file, kind } = params;
  const compressed = await compressImageToWebP(file);

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error("Please sign in again before uploading photos.");
  }

  const signRes = await fetch("/api/upload-sign", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ buildingId, ticketId }),
  });

  const signData = (await signRes.json()) as UploadSignResponse;
  if (!signRes.ok || !signData.signature) {
    throw new Error(
      signData.error || "Could not authorize photo upload. Check ImageKit config."
    );
  }

  const ext = compressed.type === "image/webp" ? "webp" : "jpg";
  const fileName = `${kind}_${ticketId}_${Date.now()}.${ext}`;

  const formData = new FormData();
  formData.append("file", compressed, fileName);
  formData.append("fileName", fileName);
  formData.append("publicKey", signData.publicKey);
  formData.append("token", signData.token);
  formData.append("expire", String(signData.expire));
  formData.append("signature", signData.signature);
  formData.append("folder", signData.folder);

  const uploadRes = await fetch(IMAGEKIT_UPLOAD_URL, {
    method: "POST",
    body: formData,
  });

  const uploadData = (await uploadRes.json()) as ImageKitUploadResponse;
  if (!uploadRes.ok || !uploadData.url) {
    throw new Error(
      uploadData.message || `ImageKit upload failed (${uploadRes.status}).`
    );
  }

  return {
    url: uploadData.url,
    sizeKb: Math.max(1, Math.round(compressed.size / 1024)),
  };
}
